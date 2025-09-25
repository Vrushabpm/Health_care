import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Calendar, 
  Video, 
  Phone, 
  FileText, 
  Users, 
  Clock,
  Stethoscope,
  UserCheck,
  MessageSquare,
  Activity,
  LogOut
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { VideoConsultation } from "@/components/VideoConsultation";
import { VoiceConsultation } from "@/components/VoiceConsultation";
import { MedicalRecords } from "@/components/MedicalRecords";

interface Appointment {
  id: string;
  patient_id: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  consultation_type: string;
  symptoms: string;
  notes: string;
  prescription: string;
  meeting_link: string;
  patient_name?: string;
  patient_phone?: string;
}

interface Patient {
  id: string;
  user_id: string;
  blood_group: string;
  allergies: string[];
  chronic_conditions: string[];
  profile?: {
    full_name: string;
    phone: string;
    date_of_birth: string;
  };
}

export default function DoctorDashboard() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [todayAppointments, setTodayAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedAppointment, setSelectedAppointment] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  
  const { user, signOut } = useAuth();
  const { toast } = useToast();

  const handleLogout = async () => {
    try {
      await signOut();
      toast({
        title: "Logged out successfully",
        description: "You have been signed out."
      });
    } catch (error) {
      toast({
        title: "Error logging out",
        description: "Please try again.",
        variant: "destructive"
      });
    }
  };

  useEffect(() => {
    if (user) {
      fetchDoctorData();
    }
  }, [user]);

  const fetchDoctorData = async () => {
    if (!user) return;
    
    try {
      // Fetch doctor's appointments
      const { data: appointmentsData, error: appointmentsError } = await supabase
        .from('appointments')
        .select('*')
        .eq('doctor_id', user.id)
        .order('scheduled_at', { ascending: true });

      if (appointmentsError) throw appointmentsError;

      // Fetch patient profiles for the appointments
      if (appointmentsData && appointmentsData.length > 0) {
        const patientIds = appointmentsData.map(apt => apt.patient_id);
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('user_id, full_name, phone')
          .in('user_id', patientIds);

        if (profilesError) throw profilesError;

        // Combine appointments with patient profiles
        const appointmentsWithPatients = appointmentsData.map(appointment => ({
          ...appointment,
          patient_name: profilesData?.find(p => p.user_id === appointment.patient_id)?.full_name || 'Unknown',
          patient_phone: profilesData?.find(p => p.user_id === appointment.patient_id)?.phone || ''
        }));

        setAppointments(appointmentsWithPatients);
      } else {
        setAppointments([]);
      }

      // Fetch patients (those who have appointments with this doctor)
      const { data: patientsData, error: patientsError } = await supabase
        .from('patients')
        .select('*')
        .in('user_id', appointmentsData?.map(apt => apt.patient_id) || []);

      if (patientsError) throw patientsError;

      // Fetch profiles for the patients
      if (patientsData && patientsData.length > 0) {
        const { data: patientProfilesData, error: patientProfilesError } = await supabase
          .from('profiles')
          .select('user_id, full_name, phone, date_of_birth')
          .in('user_id', patientsData.map(p => p.user_id));

        if (patientProfilesError) throw patientProfilesError;

        // Combine patients with their profiles
        const patientsWithProfiles = patientsData.map(patient => ({
          ...patient,
          profile: patientProfilesData?.find(p => p.user_id === patient.user_id)
        }));

        setPatients(patientsWithProfiles as unknown as Patient[]);
      } else {
        setPatients([]);
      }

      // Filter today's appointments from the processed appointments
      const today = new Date().toDateString();
      const todayApts = (appointmentsData?.filter(apt => 
        new Date(apt.scheduled_at).toDateString() === today
      ) || []);
      setTodayAppointments(todayApts as unknown as Appointment[]);

    } catch (error) {
      console.error('Error fetching doctor data:', error);
      toast({
        title: "Error fetching data",
        description: "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const updateAppointmentStatus = async (appointmentId: string, status: any) => {
    try {
      const { error } = await supabase
        .from('appointments')
        .update({ status })
        .eq('id', appointmentId);

      if (error) throw error;

      toast({
        title: "Appointment updated",
        description: `Appointment ${status} successfully`
      });

      fetchDoctorData();
    } catch (error) {
      toast({
        title: "Error updating appointment",
        description: "Please try again",
        variant: "destructive"
      });
    }
  };

  const startVideoCall = (appointmentId: string) => {
    setSelectedAppointment(appointmentId);
    setActiveTab("video");
  };

  const startVoiceCall = (appointmentId: string) => {
    setSelectedAppointment(appointmentId);
    setActiveTab("voice");
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 text-blue-800';
      case 'in_progress': return 'bg-yellow-100 text-yellow-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-bold">Doctor Dashboard</h1>
            <p className="text-muted-foreground">Manage your appointments and consultations</p>
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-6 h-6 md:w-8 md:h-8 text-primary" />
              <Badge variant="outline" className="px-2 py-1 text-xs md:text-sm">
                Dr. {user?.email?.split('@')[0]}
              </Badge>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleLogout}
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
          <Card>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs md:text-sm font-medium text-muted-foreground">Today's Appointments</p>
                  <p className="text-lg md:text-2xl font-bold">{todayAppointments.length}</p>
                </div>
                <Calendar className="w-6 h-6 md:w-8 md:h-8 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs md:text-sm font-medium text-muted-foreground">Total Appointments</p>
                  <p className="text-lg md:text-2xl font-bold">{appointments.length}</p>
                </div>
                <Clock className="w-6 h-6 md:w-8 md:h-8 text-secondary" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs md:text-sm font-medium text-muted-foreground">Total Patients</p>
                  <p className="text-lg md:text-2xl font-bold">{patients.length}</p>
                </div>
                <Users className="w-6 h-6 md:w-8 md:h-8 text-accent" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs md:text-sm font-medium text-muted-foreground">Completed</p>
                  <p className="text-lg md:text-2xl font-bold">
                    {appointments.filter(apt => apt.status === 'completed').length}
                  </p>
                </div>
                <UserCheck className="w-6 h-6 md:w-8 md:h-8 text-primary" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4 md:space-y-6">
          <TabsList className="grid w-full grid-cols-3 md:grid-cols-6 h-auto">
            <TabsTrigger value="overview" className="text-xs md:text-sm py-2">Overview</TabsTrigger>
            <TabsTrigger value="appointments" className="text-xs md:text-sm py-2">Appointments</TabsTrigger>
            <TabsTrigger value="patients" className="text-xs md:text-sm py-2">Patients</TabsTrigger>
            <TabsTrigger value="video" className="text-xs md:text-sm py-2">Video</TabsTrigger>
            <TabsTrigger value="voice" className="text-xs md:text-sm py-2">Voice</TabsTrigger>
            <TabsTrigger value="records" className="text-xs md:text-sm py-2">Records</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4 md:space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
              {/* Today's Appointments */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="w-5 h-5" />
                    Today's Schedule
                  </CardTitle>
                  <CardDescription>Your appointments for today</CardDescription>
                </CardHeader>
                <CardContent>
                  {todayAppointments.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">No appointments today</p>
                  ) : (
                    <div className="space-y-4">
                      {todayAppointments.map((appointment) => (
                        <div key={appointment.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between">
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold">{appointment.patient_name}</h3>
                                <Badge className={getStatusColor(appointment.status)}>
                                  {appointment.status}
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-600">
                                {new Date(appointment.scheduled_at).toLocaleTimeString()}
                              </p>
                              <p className="text-sm">{appointment.symptoms}</p>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => startVideoCall(appointment.id)}
                                className="bg-blue-600 hover:bg-blue-700"
                              >
                                <Video className="w-4 h-4 mr-1" />
                                Video
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => startVoiceCall(appointment.id)}
                              >
                                <Phone className="w-4 h-4 mr-1" />
                                Voice
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="w-5 h-5" />
                    Quick Actions
                  </CardTitle>
                  <CardDescription>Common tasks and shortcuts</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button 
                    onClick={() => setActiveTab("appointments")} 
                    className="w-full justify-start"
                  >
                    <Calendar className="w-4 h-4 mr-2" />
                    View All Appointments
                  </Button>
                  <Button 
                    onClick={() => setActiveTab("patients")} 
                    variant="outline" 
                    className="w-full justify-start"
                  >
                    <Users className="w-4 h-4 mr-2" />
                    Manage Patients
                  </Button>
                  <Button 
                    onClick={() => setActiveTab("records")} 
                    variant="outline" 
                    className="w-full justify-start"
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Medical Records
                  </Button>
                  <Button 
                    onClick={() => setActiveTab("video")} 
                    variant="outline" 
                    className="w-full justify-start"
                  >
                    <Video className="w-4 h-4 mr-2" />
                    Start Video Consultation
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Appointments Tab */}
          <TabsContent value="appointments">
            <Card>
              <CardHeader>
                <CardTitle>All Appointments</CardTitle>
                <CardDescription>Manage and view all your appointments</CardDescription>
              </CardHeader>
              <CardContent>
                {appointments.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No appointments found</p>
                ) : (
                  <div className="space-y-4">
                    {appointments.map((appointment) => (
                      <div key={appointment.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between">
                          <div className="space-y-2 flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold">{appointment.patient_name}</h3>
                              <Badge className={getStatusColor(appointment.status)}>
                                {appointment.status}
                              </Badge>
                              <Badge variant="outline">
                                {appointment.consultation_type}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600">
                              {new Date(appointment.scheduled_at).toLocaleString()}
                            </p>
                            <p className="text-sm"><strong>Symptoms:</strong> {appointment.symptoms}</p>
                            {appointment.notes && (
                              <p className="text-sm"><strong>Notes:</strong> {appointment.notes}</p>
                            )}
                            {appointment.prescription && (
                              <p className="text-sm"><strong>Prescription:</strong> {appointment.prescription}</p>
                            )}
                          </div>
                          <div className="flex gap-2 ml-4">
                            {appointment.status === 'scheduled' && (
                              <>
                                <Button
                                  size="sm"
                                  onClick={() => updateAppointmentStatus(appointment.id, 'in_progress')}
                                  className="bg-blue-600 hover:bg-blue-700"
                                >
                                  Start
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => startVideoCall(appointment.id)}
                                  title="Start Video Call"
                                >
                                  <Video className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => startVoiceCall(appointment.id)}
                                  title="Start Voice Call"
                                >
                                  <Phone className="w-4 h-4" />
                                </Button>
                              </>
                            )}
                            {appointment.status === 'in_progress' && (
                              <Button
                                size="sm"
                                onClick={() => updateAppointmentStatus(appointment.id, 'completed')}
                                className="bg-green-600 hover:bg-green-700"
                              >
                                Complete
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Patients Tab */}
          <TabsContent value="patients">
            <Card>
              <CardHeader>
                <CardTitle>Patient Management</CardTitle>
                <CardDescription>View and manage your patients</CardDescription>
              </CardHeader>
              <CardContent>
                {patients.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No patients found</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {patients.map((patient) => (
                      <Card key={patient.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-4">
                          <div className="space-y-2">
                            <h3 className="font-semibold">{patient.profile?.full_name}</h3>
                            <p className="text-sm text-gray-600">
                              <strong>Phone:</strong> {patient.profile?.phone}
                            </p>
                            <p className="text-sm text-gray-600">
                              <strong>Blood Group:</strong> {patient.blood_group}
                            </p>
                            {patient.allergies && patient.allergies.length > 0 && (
                              <p className="text-sm text-gray-600">
                                <strong>Allergies:</strong> {patient.allergies.join(', ')}
                              </p>
                            )}
                            {patient.chronic_conditions && patient.chronic_conditions.length > 0 && (
                              <p className="text-sm text-gray-600">
                                <strong>Conditions:</strong> {patient.chronic_conditions.join(', ')}
                              </p>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Video Calls Tab */}
          <TabsContent value="video">
            <VideoConsultation />
          </TabsContent>

          {/* Voice Calls Tab */}
          <TabsContent value="voice">
            <VoiceConsultation />
          </TabsContent>

          {/* Medical Records Tab */}
          <TabsContent value="records">
            <MedicalRecords />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}