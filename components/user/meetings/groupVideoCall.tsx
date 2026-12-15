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
  isLocal?: boolean
  cameraOn?: boolean
  objectFit?: "cover" | "contain"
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

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

const hasLiveVideo = (stream: MediaStream | null | undefined) => {
  if (!stream) return false
  return stream.getVideoTracks().some((track) => track.readyState === "live" && track.enabled)
}

const VideoTile = ({
  stream,
  name,
  muted = false,
  className = "",
  onClick,
  isLocal = false,
  cameraOn,
  objectFit = "cover",
}: VideoTileProps) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [hasVideo, setHasVideo] = useState(false)

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream ?? null
    }
  }, [stream])

  useEffect(() => {
    const update = () => setHasVideo(hasLiveVideo(stream))
    update()
    if (!stream) return

    const tracks = stream.getVideoTracks()
    tracks.forEach((track) => {
      track.addEventListener("mute", update)
      track.addEventListener("unmute", update)
      track.addEventListener("ended", update)
    })
    stream.addEventListener("addtrack", update)
    stream.addEventListener("removetrack", update)

    return () => {
      tracks.forEach((track) => {
        track.removeEventListener("mute", update)
        track.removeEventListener("unmute", update)
        track.removeEventListener("ended", update)
      })
      stream.removeEventListener("addtrack", update)
      stream.removeEventListener("removetrack", update)
    }
  }, [stream])

  const showVideo = isLocal ? Boolean(stream) && cameraOn !== false && hasVideo : Boolean(stream) && hasVideo

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl bg-[#1f1f23] ring-1 ring-white/10 ${onClick ? "cursor-pointer" : ""} ${className}`}
      style={{ aspectRatio: "16 / 9" }}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className={`h-full w-full ${objectFit === "contain" ? "object-contain bg-black" : "object-cover"} ${showVideo ? "opacity-100" : "opacity-0"}`}
      />
      {!showVideo && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#2a2a30] to-[#17171a]">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-lg font-semibold text-white sm:h-20 sm:w-20 sm:text-xl">
            {getInitials(name)}
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2">
        <span className="max-w-full truncate rounded-md bg-black/55 px-2 py-1 text-xs font-medium text-white backdrop-blur-sm">
          {name}
        </span>
      </div>
    </div>
  )
}

const getGridLayout = (count: number) => {
  if (count <= 1) return "grid-cols-1"
  if (count === 2) return "grid-cols-1 sm:grid-cols-2"
  if (count <= 4) return "grid-cols-1 sm:grid-cols-2"
  if (count <= 6) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
  return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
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

  const canComplete = new Date(meeting.dateTime).getTime() <= now
  const participantCount = joined ? Math.max(members.length, 1) : 0
  const gridLayout = getGridLayout(participantCount)

  const getStreamForMember = (memberId: string) => {
    if (memberId === me?.id) return shareStream ?? localStream
    return remoteStreams[memberId]
  }

  const getObjectFitForMember = (memberId: string): "cover" | "contain" => {
    if (memberId === me?.id && shareStream) return "contain"
    return "cover"
  }

  return (
    <div className="flex h-[calc(100dvh-64px)] min-h-0 flex-col overflow-hidden bg-[#0f1012] text-white">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#17181b] px-4 py-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{meeting.title}</p>
          <p className="text-xs text-white/60">
            {joined ? `${participantCount} / ${MAX_USERS} in call` : `${meeting.participants?.length || 0} invited`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {meeting.canManage && (
            <>
              <button
                onClick={() => confirmMeetingAction("CANCELLED")}
                className="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                onClick={() => confirmMeetingAction("COMPLETED")}
                disabled={!canComplete}
                className="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium hover:bg-white/20 disabled:opacity-40"
              >
                Complete
              </button>
            </>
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
      </div>

      {!joined ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white/5 p-6 text-center ring-1 ring-white/10">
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
          <div className="min-h-0 flex-1 overflow-auto p-2 sm:p-4">
            <div className="mx-auto flex min-h-full w-full max-w-[1600px] items-center justify-center">
              <div
                className={`grid w-full gap-2 sm:gap-3 ${gridLayout}`}
                style={{ alignContent: "center" }}
              >
                {(members.length > 0 ? members : me ? [{ id: me.id, fullname: me.fullname }] : []).map((member) => {
                  const isLocal = member.id === me?.id
                  const stream = getStreamForMember(member.id)
                  return (
                    <div key={member.id} className="min-h-0 min-w-0 flex items-center justify-center">
                      <div className="w-full max-h-full" style={{ aspectRatio: "16 / 9" }}>
                        <VideoTile
                          stream={stream}
                          name={isLocal ? `${member.fullname} (You)` : member.fullname}
                          muted={isLocal}
                          isLocal={isLocal}
                          cameraOn={isLocal ? cameraOn : undefined}
                          objectFit={getObjectFitForMember(member.id)}
                          className="h-full w-full"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="shrink-0 border-t border-white/10 bg-[#17181b] px-4 py-3 sm:py-4">
            <div className="mx-auto flex max-w-[1600px] items-center justify-center gap-3 sm:gap-4">
              <button
                onClick={toggleMic}
                className={`rounded-full p-3 transition-colors ${micOn ? "bg-white/10 hover:bg-white/20" : "bg-red-600 hover:bg-red-700"}`}
                aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
                title={micOn ? "Mute" : "Unmute"}
              >
                {micOn ? <Mic size={20} /> : <MicOff size={20} />}
              </button>

              <button
                onClick={toggleCamera}
                disabled={sharingScreen}
                className={`rounded-full p-3 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${cameraOn ? "bg-white/10 hover:bg-white/20" : "bg-red-600 hover:bg-red-700"}`}
                aria-label={cameraOn ? "Turn camera off" : "Turn camera on"}
                title={sharingScreen ? "Stop screen share to use camera" : cameraOn ? "Turn camera off" : "Turn camera on"}
              >
                {cameraOn ? <Video size={20} /> : <VideoOff size={20} />}
              </button>

              <button
                onClick={sharingScreen ? stopScreenShare : startScreenShare}
                className={`rounded-full p-3 transition-colors ${sharingScreen ? "bg-green-600 hover:bg-green-700" : "bg-white/10 hover:bg-white/20"}`}
                aria-label={sharingScreen ? "Stop screen share" : "Start screen share"}
                title={sharingScreen ? "Stop sharing" : "Share screen"}
              >
                {sharingScreen ? <ScreenShareOff size={20} /> : <ScreenShare size={20} />}
              </button>

              <button
                onClick={leaveCall}
                className="rounded-full bg-red-600 p-3 transition-colors hover:bg-red-700"
                aria-label="Leave call"
                title="Leave call"
              >
                <PhoneOff size={20} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default GroupVideoCall
