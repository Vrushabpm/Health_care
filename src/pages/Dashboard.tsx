import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Video, FileText, Pill, Stethoscope, Calendar, Activity, Plus, ArrowRight, LogOut, RotateCcw } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { SymptomChecker } from "@/components/SymptomChecker";
import { AppointmentBooking } from "@/components/AppointmentBooking";
import { MedicineTracker } from "@/components/MedicineTracker";
import { MedicineReminder } from "@/components/MedicineReminder";
import { MedicalRecords } from "@/components/MedicalRecords";
import { VideoConsultation } from "@/components/VideoConsultation";
import { VoiceConsultation } from "@/components/VoiceConsultation";
import { OfflineHealthReports } from "@/components/OfflineHealthReports";
import MobileHeader from "@/components/MobileHeader";
import MobileNavigation from "@/components/MobileNavigation";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";

const Dashboard = () => {
  const { user, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [refreshKey, setRefreshKey] = useState(0);
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const { t } = useTranslation();

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
    toast({
      title: "Refreshing data",
      description: "Fetching the latest information..."
    });
  };

  // Dynamic greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('common.goodMorning');
    if (hour < 17) return t('common.goodAfternoon');
    return t('common.goodEvening');
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast({
        title: t('toasts.logoutSuccess'),
        description: "You have been signed out."
      });
    } catch (error) {
      toast({
        title: t('toasts.logoutError'),
        description: t('toasts.tryAgain'),
        variant: "destructive"
      });
    }
  };

  const quickStats = [
    { label: t('dashboard.quickStats.nextAppointment'), value: "--", icon: Calendar, color: "text-primary" },
    { label: t('dashboard.quickStats.medicineDue'), value: "--", icon: Pill, color: "text-accent" },
    { label: t('dashboard.quickStats.healthScore'), value: "--", icon: Activity, color: "text-secondary" }
  ];

  const quickActions = [
    { 
      title: t('dashboard.quickActions.symptomCheck'), 
      icon: Stethoscope, 
      color: "bg-primary", 
      action: () => setActiveTab("symptoms"),
      description: t('dashboard.quickActions.descriptions.aiHealthAssessment')
    },
    { 
      title: t('dashboard.quickActions.bookAppointment'), 
      icon: Calendar, 
      color: "bg-secondary", 
      action: () => setActiveTab("appointments"),
      description: t('dashboard.quickActions.descriptions.scheduleWithDoctor')
    },
    { 
      title: t('dashboard.quickActions.findMedicine'), 
      icon: Pill, 
      color: "bg-accent", 
      action: () => setActiveTab("medicines"),
      description: t('dashboard.quickActions.descriptions.checkAvailability')
    },
    { 
      title: t('dashboard.quickActions.videoCall'), 
      icon: Video, 
      color: "bg-primary", 
      action: () => setActiveTab("video"),
      description: t('dashboard.quickActions.descriptions.connectNow')
    }
  ];

  // Remove demo data - start with empty state for new users
  const upcomingReminders: Array<{ medicine: string; time: string; dose: string }> = [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <MobileHeader />
      
      <div className={`${isMobile ? 'pb-20' : ''}`}>
        {activeTab === "overview" && (
          <div className="px-4 py-6 space-y-6">
            {/* Welcome Section */}
            <div className="text-center py-4">
              <h2 className="text-xl font-bold mb-1">{getGreeting()}</h2>
              <p className="text-muted-foreground text-sm">{t('common.howFeeling')}</p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-3">
              {quickStats.map((stat, index) => (
                <Card key={index} className="p-4 text-center">
                  <stat.icon className={`w-6 h-6 mx-auto mb-2 ${stat.color}`} />
                  <p className="text-lg font-bold">{stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </Card>
              ))}
            </div>

            {/* Quick Actions */}
            <div>
              <h3 className="text-lg font-semibold mb-4">{t('dashboard.quickActions.title')}</h3>
              <div className="grid grid-cols-2 gap-3">
                {quickActions.map((action, index) => (
                  <Card 
                    key={index} 
                    className="p-4 cursor-pointer hover:shadow-md transition-shadow"
                    onClick={action.action}
                  >
                    <div className={`w-12 h-12 rounded-xl ${action.color} flex items-center justify-center mb-3`}>
                      <action.icon className="w-6 h-6 text-white" />
                    </div>
                    <h4 className="font-semibold text-sm mb-1">{action.title}</h4>
                    <p className="text-xs text-muted-foreground">{action.description}</p>
                  </Card>
                ))}
              </div>
            </div>

            {/* Medicine Reminders */}
            <Card className="p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">{t('dashboard.medicineReminders.title')}</h3>
                <Button size="sm" variant="ghost" onClick={() => setActiveTab("reminders")}>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-3">
                {upcomingReminders.length === 0 ? (
                  <p className="text-center text-muted-foreground text-sm py-4">
                    {t('dashboard.medicineReminders.noReminders')}
                  </p>
                ) : (
                  upcomingReminders.map((reminder, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                          <Pill className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{reminder.medicine}</p>
                          <p className="text-xs text-muted-foreground">{reminder.dose}</p>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-xs">{reminder.time}</Badge>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Emergency Button */}
            <Card className="p-4 bg-red-50 border-red-200">
              <Button 
                className="w-full bg-red-600 hover:bg-red-700 text-white" 
                size="lg"
                onClick={() => {
                  toast({
                    title: "Emergency Call Initiated",
                    description: "Connecting you to emergency services...",
                  });
                  // In a real app, this would initiate an actual emergency call
                  setTimeout(() => {
                    window.open('tel:911', '_self');
                  }, 1000);
                }}
              >
                <Plus className="w-5 h-5 mr-2" />
                Emergency Call
              </Button>
            </Card>
          </div>
        )}

        {activeTab === "symptoms" && (
          <div className="px-4 py-6">
            <SymptomChecker />
          </div>
        )}

        {activeTab === "appointments" && (
          <div className="px-4 py-6">
            <div className="mb-4 flex justify-between items-center">
              <h2 className="text-xl font-bold">Book Appointment</h2>
              <Button variant="outline" size="sm" onClick={handleRefresh} className="gap-2">
                <RotateCcw className="w-4 h-4" />
                Refresh
              </Button>
            </div>
            <AppointmentBooking key={refreshKey} />
          </div>
        )}

        {activeTab === "medicines" && (
          <div className="px-4 py-6">
            <MedicineTracker />
          </div>
        )}

        {activeTab === "reminders" && (
          <div className="px-4 py-6">
            <MedicineReminder />
          </div>
        )}

        {activeTab === "records" && (
          <div className="px-4 py-6 space-y-6">
            <MedicalRecords />
            <OfflineHealthReports />
          </div>
        )}

        {activeTab === "video" && (
          <div className="px-4 py-6">
            <VideoConsultation />
          </div>
        )}

        {activeTab === "voice" && (
          <div className="px-4 py-6">
            <VoiceConsultation />
          </div>
        )}

      </div>
      
      {isMobile && <MobileNavigation activeTab={activeTab} setActiveTab={setActiveTab} />}
    </div>
  );
};

export default Dashboard;