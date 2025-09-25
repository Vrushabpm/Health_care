import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Video, Phone, Clock, Calendar, User, AlertCircle, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Appointment {
  id: string;
  scheduled_at: string;
  doctor_id: string;
  patient_id: string;
  status: string;
  consultation_type: string;
  duration_minutes: number;
  symptoms: string;
}

interface VideoSession {
  id: string;
  appointment_id: string;
  session_id: string;
  room_url: string;
  status: string;
  started_at: string;
  ended_at: string;
  duration_minutes: number;
}

export const VideoConsultation = () => {
  const [upcomingAppointments, setUpcomingAppointments] = useState<Appointment[]>([]);
  const [activeSession, setActiveSession] = useState<VideoSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchUpcomingAppointments();
    checkActiveSession();
  }, []);

  const fetchUpcomingAppointments = async () => {
    if (!user) return;

    try {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .or(`patient_id.eq.${user.id},doctor_id.eq.${user.id}`)
        .eq('status', 'scheduled')
        .eq('consultation_type', 'video')
        .gte('scheduled_at', now)
        .order('scheduled_at', { ascending: true })
        .limit(5);
      
      if (error) throw error;
      setUpcomingAppointments(data || []);
    } catch (error) {
      console.error("Error fetching appointments:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const checkActiveSession = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('video_sessions')
        .select('*, appointments(*)')
        .eq('status', 'active')
        .or(`appointments.patient_id.eq.${user.id},appointments.doctor_id.eq.${user.id}`)
        .single();
      
      if (data && !error) {
        setActiveSession(data);
      }
    } catch (error) {
      // No active session is expected in most cases
    }
  };

  const createVideoSession = async (appointmentId: string) => {
    setIsJoining(true);
    try {
      const { data, error } = await supabase.functions.invoke('video-consultation', {
        body: {
          action: 'create_session',
          appointmentId
        }
      });

      if (error) throw error;

      if (data.success) {
        setActiveSession(data.session);
        toast({
          title: "Video session created",
          description: "You can now join the consultation"
        });
      } else {
        throw new Error(data.error || "Failed to create session");
      }
    } catch (error) {
      toast({
        title: "Session creation failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsJoining(false);
    }
  };

  const startVideoSession = async (appointmentId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('video-consultation', {
        body: {
          action: 'start_session',
          appointmentId
        }
      });

      if (error) throw error;

      if (data.success) {
        setActiveSession(data.session);
        // Open video call in new tab/window
        if (data.session.room_url) {
          window.open(data.session.room_url, '_blank', 'width=1200,height=800');
        }
        
        toast({
          title: "Video call started",
          description: "The video consultation window has opened"
        });
      } else {
        throw new Error(data.error || "Failed to start session");
      }
    } catch (error) {
      toast({
        title: "Failed to start video call",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    }
  };

  const endVideoSession = async (appointmentId: string, duration: number = 0) => {
    try {
      const { data, error } = await supabase.functions.invoke('video-consultation', {
        body: {
          action: 'end_session',
          appointmentId,
          roomData: { duration }
        }
      });

      if (error) throw error;

      if (data.success) {
        setActiveSession(null);
        toast({
          title: "Video call ended",
          description: "The consultation has been completed"
        });
        
        // Refresh appointments
        fetchUpcomingAppointments();
      } else {
        throw new Error(data.error || "Failed to end session");
      }
    } catch (error) {
      toast({
        title: "Failed to end session",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    }
  };

  const formatDateTime = (dateTime: string) => {
    const date = new Date(dateTime);
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
  };

  const isAppointmentSoon = (scheduledAt: string) => {
    const appointmentTime = new Date(scheduledAt);
    const now = new Date();
    const timeDiff = appointmentTime.getTime() - now.getTime();
    const minutesDiff = timeDiff / (1000 * 60);
    return minutesDiff <= 15 && minutesDiff >= -5; // 15 minutes before to 5 minutes after
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p>Loading video consultation data...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Active Session */}
      {activeSession && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            <div className="flex items-center justify-between">
              <div>
                <strong>Active Video Session</strong>
                <p className="text-sm mt-1">Your consultation is currently in progress</p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(activeSession.room_url, '_blank')}
                >
                  <Video className="w-4 h-4 mr-1" />
                  Rejoin Call
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => endVideoSession(activeSession.appointment_id, 30)}
                >
                  End Call
                </Button>
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Upcoming Video Appointments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Video className="w-5 h-5" />
            Video Consultations
          </CardTitle>
          <CardDescription>
            Manage your upcoming video appointments and active sessions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {upcomingAppointments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Video className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No upcoming video consultations</p>
              <p className="text-sm mt-2">Book an appointment to schedule a video call</p>
            </div>
          ) : (
            <div className="space-y-4">
              {upcomingAppointments.map((appointment) => {
                const { date, time } = formatDateTime(appointment.scheduled_at);
                const isSoon = isAppointmentSoon(appointment.scheduled_at);
                
                return (
                  <div key={appointment.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant={isSoon ? "default" : "outline"}>
                            {isSoon ? "Ready to Join" : "Scheduled"}
                          </Badge>
                          <Badge variant="outline">
                            <Video className="w-3 h-3 mr-1" />
                            Video Call
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {date}
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {time}
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {appointment.duration_minutes} min
                          </div>
                        </div>

                        <div className="text-sm">
                          <strong>Reason:</strong> {appointment.symptoms}
                        </div>

                        {isSoon && (
                          <Alert className="border-blue-200 bg-blue-50">
                            <AlertCircle className="h-4 w-4 text-blue-600" />
                            <AlertDescription className="text-blue-800">
                              Your appointment is starting soon. You can join the video call now.
                            </AlertDescription>
                          </Alert>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 ml-4">
                        {isSoon ? (
                          <>
                            <Button
                              onClick={() => createVideoSession(appointment.id)}
                              disabled={isJoining}
                              className="min-w-[120px]"
                            >
                              <Video className="w-4 h-4 mr-1" />
                              {isJoining ? "Creating..." : "Start Call"}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => startVideoSession(appointment.id)}
                            >
                              <Phone className="w-4 h-4 mr-1" />
                              Quick Join
                            </Button>
                          </>
                        ) : (
                          <Button variant="outline" disabled>
                            <Clock className="w-4 h-4 mr-1" />
                            Not Yet
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle>Video Call Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">1</div>
            <p className="text-sm">Join the call 5-10 minutes before your scheduled appointment time</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">2</div>
            <p className="text-sm">Ensure you have a stable internet connection and working camera/microphone</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">3</div>
            <p className="text-sm">Have your medical history and current symptoms ready to discuss</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">4</div>
            <p className="text-sm">Keep any relevant documents or medicine bottles nearby for reference</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};