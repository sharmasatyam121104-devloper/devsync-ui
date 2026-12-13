"use client";

import React, { useEffect, useState } from "react";
import httpRequest from "@/lib/http";
import clientCatchError from "@/lib/clientCatchError";
import dayjs from "dayjs";
import { message, Modal } from "antd";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

type MeetingStatus = "UPCOMING" | "ONGOING" | "COMPLETED" | "CANCELLED";

interface IMeeting {
  _id: string;
  title: string;
  dateTime: string;
  joinEnabled: boolean;
  meetingLink: string | null;
  status: MeetingStatus;
  canManage: boolean;
}

const badgeFor = (meeting: IMeeting) => {
  if (meeting.status === "CANCELLED") {
    return { text: "CANCELLED", className: "bg-red-100 text-red-700" };
  }
  if (meeting.status === "COMPLETED") {
    return { text: "COMPLETED", className: "bg-gray-200 text-gray-700" };
  }
  if (meeting.joinEnabled) {
    return { text: "LIVE", className: "bg-green-100 text-green-700" };
  }
  return { text: "UPCOMING", className: "bg-yellow-100 text-yellow-700" };
};

const UpcomingMeetings: React.FC = () => {
  const [meetings, setMeetings] = useState<IMeeting[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const fetchMeetings = async () => {
    try {
      setLoading(true);
      const res = await httpRequest.get("/meeting");
      setMeetings(res.data.meetings);
    } catch (error) {
      return clientCatchError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMeetings();
  }, []);

  const updateStatus = async (meetingId: string, status: "CANCELLED" | "COMPLETED") => {
    try {
      await httpRequest.patch(`/meeting/${meetingId}/status`, { status });
      message.success(status === "CANCELLED" ? "Meeting cancelled" : "Meeting marked as completed");
      fetchMeetings();
    } catch (error) {
      return clientCatchError(error);
    }
  };

  const confirmAction = (meeting: IMeeting, status: "CANCELLED" | "COMPLETED") => {
    const isCancel = status === "CANCELLED";

    Modal.confirm({
      title: isCancel ? "Cancel this meeting?" : "Mark this meeting as completed?",
      content: isCancel
        ? "Participants will no longer be able to join this meeting."
        : "The meeting will be closed and marked as completed.",
      okText: isCancel ? "Cancel meeting" : "Mark completed",
      okButtonProps: { danger: isCancel },
      onOk: () => updateStatus(meeting._id, status),
    });
  };

  return (
    <div className="md:p-6">

      {/*  Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold">Upcoming Meetings</h2>
        <p className="text-gray-500 text-sm">
          View and join your scheduled meetings
        </p>
      </div>

      {/*  Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

        {meetings.map((meeting) => {
          const badge = badgeFor(meeting);
          const finished = meeting.status === "CANCELLED" || meeting.status === "COMPLETED";
          const canComplete = new Date(meeting.dateTime).getTime() <= Date.now();

          return (
            <Card
              key={meeting._id}
              className="rounded-2xl border hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
            >
              {/* Header */}
              <CardHeader className="flex flex-row justify-between items-start">
                <div>
                  <CardTitle className="text-lg font-semibold">
                    {meeting.title}
                  </CardTitle>
                  <p className="text-xs text-gray-500 mt-1">
                    {dayjs(meeting.dateTime).format("DD MMM YYYY, hh:mm A")}
                  </p>
                </div>

                <Badge className={badge.className}>
                  {badge.text}
                </Badge>
              </CardHeader>

              {/* Content */}
              <CardContent>
                <div className="flex flex-col gap-3">

                  {meeting.canManage && !finished && (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => confirmAction(meeting, "CANCELLED")}
                      >
                        Cancel
                      </Button>
                      <Button
                        className="flex-1"
                        disabled={!canComplete}
                        onClick={() => confirmAction(meeting, "COMPLETED")}
                      >
                        Complete
                      </Button>
                    </div>
                  )}

                  {/*  Join Button */}
                  {finished ? (
                    <Button className="w-full" disabled variant="secondary">
                      {meeting.status === "CANCELLED" ? "Meeting cancelled" : "Meeting completed"}
                    </Button>
                  ) : meeting.joinEnabled ? (
                    <Button
                      className="w-full"
                      onClick={() => router.push(`meetings/join-meeting/${meeting._id}`)}
                    >
                      Join Meeting
                    </Button>
                  ) : (
                    <Button className="w-full" disabled variant="secondary">
                      Join available 5 min before
                    </Button>
                  )}

                  {meeting.canManage && !finished && !canComplete && (
                    <p className="text-[11px] text-gray-400">
                      Complete unlocks after the meeting starts.
                    </p>
                  )}

                </div>
              </CardContent>
            </Card>
          );
        })}

      </div>

      {/*  Empty State */}
      {!loading && meetings.length === 0 && (
        <div className="text-center text-gray-500 mt-10">
          No upcoming meetings
        </div>
      )}

    </div>
  );
};

export default UpcomingMeetings;
