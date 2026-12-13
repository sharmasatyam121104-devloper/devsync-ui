"use client"

import { useEffect, useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  PhoneCall,
  Users,
  ScreenShare,
  ScreenShareOff,
} from "lucide-react"
import { message, Modal } from "antd"
import httpRequest from "@/lib/http"
import { getSession } from "@/lib/getSession"
import clientCatchError from "@/lib/clientCatchError"
import socket from "@/lib/socketClient"

type MeetingStatus = "UPCOMING" | "ONGOING" | "COMPLETED" | "CANCELLED"

interface Session {
  id: string
  email: string
  fullname: string
  role: "USER" | "ADMIN"
}

interface PeerInfo {
  id: string
  fullname: string
}

interface Meeting {
  _id: string
  title: string
  description: string
  dateTime: string
  status: MeetingStatus
  canManage: boolean
  participants?: { _id: string; fullname: string; email: string }[]
}

interface OfferPayload {
  from: string
  fromName: string
  offer: RTCSessionDescriptionInit
}

interface AnswerPayload {
  from: string
  answer: RTCSessionDescriptionInit
}

interface CandidatePayload {
  from: string
  candidate: RTCIceCandidateInit
}

interface VideoTileProps {
  stream: MediaStream | null | undefined
  name: string
  muted?: boolean
  className?: string
  onClick?: () => void
}

const MAX_USERS = 6

const getIceServers = (): RTCIceServer[] => {
  const servers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }]
  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL

  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    })
  }

  return servers
}

const VideoTile = ({ stream, name, muted = false, className = "", onClick }: VideoTileProps) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream ?? null
    }
  }, [stream])

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl bg-gray-900 ${className}`}
    >
      <video ref={videoRef} autoPlay playsInline muted={muted} className="h-full w-full object-cover" />
      <span className="absolute bottom-2 left-2 rounded-lg bg-black/50 px-2 py-1 text-xs text-white">
        {name}
      </span>
    </div>
  )
}

const GroupVideoCall = () => {
  const params = useParams()
  const router = useRouter()
  const meetingId = params.meetingId as string

  const [me, setMe] = useState<Session | null>(null)
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [loadError, setLoadError] = useState("")
  const [members, setMembers] = useState<PeerInfo[]>([])
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({})
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [shareStream, setShareStream] = useState<MediaStream | null>(null)
  const [joined, setJoined] = useState(false)
  const [micOn, setMicOn] = useState(true)
  const [cameraOn, setCameraOn] = useState(true)
  const [sharingScreen, setSharingScreen] = useState(false)
  const [mainId, setMainId] = useState("")
  const [now, setNow] = useState(() => Date.now())

  const meRef = useRef<Session | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const screenTrackRef = useRef<MediaStreamTrack | null>(null)
  const peersRef = useRef<Record<string, RTCPeerConnection>>({})
  const pendingCandidatesRef = useRef<Record<string, RTCIceCandidateInit[]>>({})

  useEffect(() => {
    const loadSession = async () => {
      const data = await getSession()
      if (!data) return
      setMe(data as Session)
      meRef.current = data as Session
    }
    loadSession()
  }, [])

  useEffect(() => {
    if (!meetingId) return

    const loadMeeting = async () => {
      try {
        const { data } = await httpRequest.get(`/meeting/${meetingId}`)
        setMeeting(data)
      } catch (error) {
        clientCatchError(error)
        setLoadError("Meeting not found, or you are not a participant.")
      }
    }

    loadMeeting()
  }, [meetingId])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const createPeer = (peerId: string) => {
      const existing = peersRef.current[peerId]
      if (existing) return existing

      const pc = new RTCPeerConnection({ iceServers: getIceServers() })
      peersRef.current[peerId] = pc
      if (!pendingCandidatesRef.current[peerId]) {
        pendingCandidatesRef.current[peerId] = []
      }

      const local = localStreamRef.current
      if (local) {
        local.getTracks().forEach((track) => pc.addTrack(track, local))
      }

      const screenTrack = screenTrackRef.current
      if (screenTrack) {
        const sender = pc.getSenders().find((item) => item.track?.kind === "video")
        sender?.replaceTrack(screenTrack)
      }

      pc.onicecandidate = (event) => {
        if (!event.candidate) return
        socket.emit("video-ice-candidate", {
          to: peerId,
          roomId: meetingId,
          candidate: event.candidate,
        })
      }

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0]
        if (!remoteStream) return
        setRemoteStreams((prev) => ({ ...prev, [peerId]: remoteStream }))
      }

      return pc
    }

    const flushCandidates = async (peerId: string) => {
      const pc = peersRef.current[peerId]
      const pending = pendingCandidatesRef.current[peerId] || []
      pendingCandidatesRef.current[peerId] = []
      if (!pc) return

      for (const candidate of pending) {
        await pc.addIceCandidate(candidate).catch(() => undefined)
      }
    }

    const makeOffer = async (peerId: string) => {
      const pc = createPeer(peerId)
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      socket.emit("video-offer", { to: peerId, roomId: meetingId, offer })
    }

    const handleOffer = async (payload: OfferPayload) => {
      setMembers((prev) =>
        prev.some((member) => member.id === payload.from)
          ? prev
          : [...prev, { id: payload.from, fullname: payload.fromName }]
      )

      const pc = createPeer(payload.from)
      await pc.setRemoteDescription(payload.offer)
      await flushCandidates(payload.from)

      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      socket.emit("video-answer", { to: payload.from, roomId: meetingId, answer })
    }

    const handleAnswer = async (payload: AnswerPayload) => {
      const pc = peersRef.current[payload.from]
      if (!pc) return

      await pc.setRemoteDescription(payload.answer)
      await flushCandidates(payload.from)
    }

    const handleCandidate = async (payload: CandidatePayload) => {
      const pc = peersRef.current[payload.from]

      if (!pc || !pc.remoteDescription) {
        pendingCandidatesRef.current[payload.from] = [
          ...(pendingCandidatesRef.current[payload.from] || []),
          payload.candidate,
        ]
        return
      }

      await pc.addIceCandidate(payload.candidate).catch(() => undefined)
    }

    const closePeer = (peerId: string) => {
      const pc = peersRef.current[peerId]
      if (pc) {
        pc.onicecandidate = null
        pc.ontrack = null
        pc.close()
      }

      delete peersRef.current[peerId]
      delete pendingCandidatesRef.current[peerId]

      setRemoteStreams((prev) => {
        const next = { ...prev }
        delete next[peerId]
        return next
      })
    }

    const stopAll = () => {
      Object.values(peersRef.current).forEach((pc) => pc.close())
      peersRef.current = {}
      pendingCandidatesRef.current = {}
      localStreamRef.current?.getTracks().forEach((track) => track.stop())
      localStreamRef.current = null
      if (screenTrackRef.current) {
        screenTrackRef.current.onended = null
        screenTrackRef.current.stop()
        screenTrackRef.current = null
      }
      setLocalStream(null)
      setShareStream(null)
      setSharingScreen(false)
      setRemoteStreams({})
      setMembers([])
      setJoined(false)
    }

    const handleRoomUsers = (peers: PeerInfo[]) => {
      const self = meRef.current
      setMembers(self ? [{ id: self.id, fullname: self.fullname }, ...peers] : peers)
      peers.forEach((peer) => { void makeOffer(peer.id) })
    }

    const handleUserJoined = (peer: PeerInfo) => {
      setMembers((prev) =>
        prev.some((member) => member.id === peer.id) ? prev : [...prev, peer]
      )
    }

    const handleUserLeft = (payload: { id: string }) => {
      closePeer(payload.id)
      setMembers((prev) => prev.filter((member) => member.id !== payload.id))
    }

    const handleRoomFull = () => {
      message.error("Meeting is full (max 6 people).")
      stopAll()
    }

    const handleMeetingEnded = (payload: { status: string }) => {
      message.info(
        payload.status === "CANCELLED"
          ? "Meeting was cancelled by the host."
          : "Meeting has ended."
      )
      stopAll()
      router.push("/user/meetings")
    }

    socket.on("video-room-users", handleRoomUsers)
    socket.on("video-user-joined", handleUserJoined)
    socket.on("video-user-left", handleUserLeft)
    socket.on("video-offer", handleOffer)
    socket.on("video-answer", handleAnswer)
    socket.on("video-ice-candidate", handleCandidate)
    socket.on("video-room-full", handleRoomFull)
    socket.on("video-meeting-ended", handleMeetingEnded)

    return () => {
      socket.off("video-room-users", handleRoomUsers)
      socket.off("video-user-joined", handleUserJoined)
      socket.off("video-user-left", handleUserLeft)
      socket.off("video-offer", handleOffer)
      socket.off("video-answer", handleAnswer)
      socket.off("video-ice-candidate", handleCandidate)
      socket.off("video-room-full", handleRoomFull)
      socket.off("video-meeting-ended", handleMeetingEnded)
    }
  }, [meetingId, router])

  useEffect(() => {
    return () => {
      socket.emit("leave-video-room")
      Object.values(peersRef.current).forEach((pc) => pc.close())
      peersRef.current = {}
      localStreamRef.current?.getTracks().forEach((track) => track.stop())
      localStreamRef.current = null
      if (screenTrackRef.current) {
        screenTrackRef.current.onended = null
        screenTrackRef.current.stop()
        screenTrackRef.current = null
      }
    }
  }, [])

  const joinCall = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      message.error("Camera/mic is not available. Open the site over https in Chrome or Safari.")
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      localStreamRef.current = stream
      setLocalStream(stream)
      setMicOn(true)
      setCameraOn(true)
      setMainId(meRef.current?.id || "")
      if (meRef.current) {
        setMembers([{ id: meRef.current.id, fullname: meRef.current.fullname }])
      }
      setJoined(true)
      socket.emit("join-video-room", meetingId)
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        message.error("Camera/mic blocked. Allow permissions from browser site settings and reload.")
        return
      }
      clientCatchError(error)
    }
  }

  const leaveCall = () => {
    socket.emit("leave-video-room")
    Object.values(peersRef.current).forEach((pc) => pc.close())
    peersRef.current = {}
    localStreamRef.current?.getTracks().forEach((track) => track.stop())
    localStreamRef.current = null
    if (screenTrackRef.current) {
      screenTrackRef.current.onended = null
      screenTrackRef.current.stop()
      screenTrackRef.current = null
    }
    setLocalStream(null)
    setShareStream(null)
    setSharingScreen(false)
    setRemoteStreams({})
    setMembers([])
    setJoined(false)
    setMainId("")
    router.push("/user/meetings")
  }

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0]
    if (!track) return
    track.enabled = !track.enabled
    setMicOn(track.enabled)
  }

  const toggleCamera = () => {
    if (sharingScreen) return
    const track = localStreamRef.current?.getVideoTracks()[0]
    if (!track) return
    track.enabled = !track.enabled
    setCameraOn(track.enabled)
  }

  const startScreenShare = async () => {
    if (typeof navigator.mediaDevices?.getDisplayMedia !== "function") {
      message.info("Screen sharing is not supported on this device. Please use a desktop or laptop.")
      return
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      const track = stream.getVideoTracks()[0]
      if (!track) return

      screenTrackRef.current = track
      setShareStream(stream)
      setSharingScreen(true)
      track.onended = () => stopScreenShare()

      Object.values(peersRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((item) => item.track?.kind === "video")
        sender?.replaceTrack(track)
      })
    } catch (error) {
      clientCatchError(error)
    }
  }

  const stopScreenShare = () => {
    const screenTrack = screenTrackRef.current
    if (screenTrack) {
      screenTrack.onended = null
      screenTrack.stop()
    }
    screenTrackRef.current = null
    setShareStream(null)
    setSharingScreen(false)

    const cameraTrack = localStreamRef.current?.getVideoTracks()[0] ?? null
    Object.values(peersRef.current).forEach((pc) => {
      const sender = pc.getSenders().find((item) => item.track?.kind === "video")
      sender?.replaceTrack(cameraTrack)
    })
  }

  const updateMeeting = async (status: "CANCELLED" | "COMPLETED") => {
    try {
      await httpRequest.patch(`/meeting/${meetingId}/status`, { status })
      socket.emit("video-end-meeting", { roomId: meetingId, status })
      message.success(status === "CANCELLED" ? "Meeting cancelled" : "Meeting marked as completed")
      leaveCall()
    } catch (error) {
      clientCatchError(error)
    }
  }

  const confirmMeetingAction = (status: "CANCELLED" | "COMPLETED") => {
    const isCancel = status === "CANCELLED"

    Modal.confirm({
      title: isCancel ? "Cancel this meeting?" : "Mark as completed?",
      content: isCancel
        ? "Participants will be removed from the call and cannot join again."
        : "The meeting will be closed and marked as completed.",
      okText: isCancel ? "Cancel meeting" : "Mark completed",
      okButtonProps: { danger: isCancel },
      onOk: () => updateMeeting(status),
    })
  }

  if (!meeting) {
    if (loadError) {
      return (
        <div className="flex h-[calc(100vh-64px)] flex-col items-center justify-center gap-4 bg-black px-6 text-center text-white">
          <p className="text-lg font-semibold">{loadError}</p>
          <button
            onClick={() => router.push("/user/meetings")}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/20"
          >
            Back to meetings
          </button>
        </div>
      )
    }

    return (
      <div className="flex h-[calc(100vh-64px)] items-center justify-center bg-black text-white">
        Loading meeting...
      </div>
    )
  }

  if (meeting.status === "CANCELLED" || meeting.status === "COMPLETED") {
    return (
      <div className="flex h-[calc(100vh-64px)] flex-col items-center justify-center gap-4 bg-black px-6 text-center text-white">
        <p className="text-lg font-semibold">
          {meeting.status === "CANCELLED"
            ? "This meeting has been cancelled."
            : "This meeting has been completed."}
        </p>
        <button
          onClick={() => router.push("/user/meetings")}
          className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/20"
        >
          Back to meetings
        </button>
      </div>
    )
  }

  const activeId = members.some((member) => member.id === mainId) ? mainId : members[0]?.id
  const mainMember = members.find((member) => member.id === activeId) || members[0]
  const thumbs = members.filter((member) => member.id !== mainMember?.id)
  const canComplete = new Date(meeting.dateTime).getTime() <= now

  return (
    <div className="flex h-[calc(100vh-64px)] flex-col bg-black text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <p className="font-semibold">{meeting.title}</p>
          <p className="text-xs text-white/60">
            {members.length} / {MAX_USERS} in call
          </p>
        </div>

        {meeting.canManage && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => confirmMeetingAction("CANCELLED")}
              className="rounded-lg bg-white/10 px-3 py-2 text-xs hover:bg-white/20"
            >
              Cancel
            </button>
            <button
              onClick={() => confirmMeetingAction("COMPLETED")}
              disabled={!canComplete}
              className="rounded-lg bg-white/10 px-3 py-2 text-xs hover:bg-white/20 disabled:opacity-40"
            >
              Complete
            </button>
          </div>
        )}

        {joined && (
          <button
            onClick={leaveCall}
            className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold hover:bg-red-700"
          >
            Leave
          </button>
        )}
      </div>

      {!joined ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white/5 p-6 text-center">
            <div className="flex justify-center">
              <Users className="text-white/60" size={32} />
            </div>
            <p className="text-lg font-semibold">{meeting.title}</p>
            <p className="text-sm text-white/60">
              {meeting.participants?.length || 0} participants invited
            </p>
            <p className="text-xs text-white/40">Maximum {MAX_USERS} people can join</p>
            <button
              onClick={joinCall}
              disabled={!me}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 font-semibold hover:bg-green-700 disabled:opacity-50"
            >
              <PhoneCall size={18} />
              Join Call
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 p-4">
            {mainMember && (
              <VideoTile
                stream={
                  mainMember.id === me?.id
                    ? shareStream ?? localStream
                    : remoteStreams[mainMember.id]
                }
                name={mainMember.id === me?.id ? `${mainMember.fullname} (You)` : mainMember.fullname}
                muted={mainMember.id === me?.id}
                className="h-full w-full"
              />
            )}
          </div>

          <div className="flex gap-3 overflow-x-auto px-4 pb-2">
            {thumbs.map((member) => (
              <VideoTile
                key={member.id}
                stream={
                  member.id === me?.id
                    ? shareStream ?? localStream
                    : remoteStreams[member.id]
                }
                name={member.id === me?.id ? `${member.fullname} (You)` : member.fullname}
                muted={member.id === me?.id}
                onClick={() => setMainId(member.id)}
                className="aspect-video w-40 shrink-0 cursor-pointer hover:opacity-80"
              />
            ))}
          </div>

          <div className="flex items-center justify-center gap-4 border-t border-white/10 py-4">
            <button
              onClick={toggleMic}
              className={`rounded-full p-3 ${micOn ? "bg-white/10 hover:bg-white/20" : "bg-red-600 hover:bg-red-700"}`}
            >
              {micOn ? <Mic size={20} /> : <MicOff size={20} />}
            </button>

            <button
              onClick={toggleCamera}
              disabled={sharingScreen}
              className={`rounded-full p-3 disabled:opacity-40 ${cameraOn ? "bg-white/10 hover:bg-white/20" : "bg-red-600 hover:bg-red-700"}`}
            >
              {cameraOn ? <Video size={20} /> : <VideoOff size={20} />}
            </button>

            <button
              onClick={sharingScreen ? stopScreenShare : startScreenShare}
              className={`rounded-full p-3 ${sharingScreen ? "bg-green-600 hover:bg-green-700" : "bg-white/10 hover:bg-white/20"}`}
            >
              {sharingScreen ? <ScreenShare size={20} /> : <ScreenShareOff size={20} />}
            </button>

            <button
              onClick={leaveCall}
              className="rounded-full bg-red-600 p-3 hover:bg-red-700"
            >
              <PhoneOff size={20} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default GroupVideoCall
