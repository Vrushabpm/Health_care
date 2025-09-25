import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FileText, Plus, Download, Upload, Wifi, WifiOff, RefreshCw as Sync, Clock, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface HealthReport {
  id: string;
  title: string;
  type: 'vital_signs' | 'symptom_report' | 'medication_log' | 'appointment_summary' | 'lab_result';
  data: any;
  created_at: string;
  synced: boolean;
  offline_id?: string;
}

interface VitalSigns {
  blood_pressure_systolic?: number;
  blood_pressure_diastolic?: number;
  heart_rate?: number;
  temperature?: number;
  weight?: number;
  height?: number;
  oxygen_saturation?: number;
  glucose_level?: number;
}

export const OfflineHealthReports = () => {
  const [reports, setReports] = useState<HealthReport[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isAddingReport, setIsAddingReport] = useState(false);
  const [reportType, setReportType] = useState<HealthReport['type']>('vital_signs');
  const [newReport, setNewReport] = useState({
    title: '',
    data: {}
  });
  
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    loadReports();
    
    // Listen for online/offline status
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineReports();
    };
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadReports = async () => {
    // Load from localStorage (offline storage)
    const offlineReports = JSON.parse(localStorage.getItem('health_reports') || '[]');
    
    if (isOnline && user) {
      try {
        // Load from Supabase when online
        const { data, error } = await supabase
          .from('health_reports')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        // Merge offline and online reports
        const mergedReports = [...offlineReports, ...(data || [])];
        const uniqueReports = mergedReports.filter((report, index, self) => 
          index === self.findIndex(r => r.id === report.id || r.offline_id === report.offline_id)
        );
        
        setReports(uniqueReports);
      } catch (error) {
        console.error('Error loading online reports:', error);
        setReports(offlineReports);
      }
    } else {
      setReports(offlineReports);
    }
    
    setIsLoading(false);
  };

  const saveReportOffline = (report: HealthReport) => {
    const offlineReports = JSON.parse(localStorage.getItem('health_reports') || '[]');
    offlineReports.push(report);
    localStorage.setItem('health_reports', JSON.stringify(offlineReports));
  };

  const syncOfflineReports = async () => {
    if (!user || !isOnline) return;
    
    setIsSyncing(true);
    const offlineReports = JSON.parse(localStorage.getItem('health_reports') || '[]');
    const unsyncedReports = offlineReports.filter((report: HealthReport) => !report.synced);
    
    try {
      for (const report of unsyncedReports) {
        await supabase
          .from('health_reports')
          .insert({
            user_id: user.id,
            title: report.title,
            report_type: report.type,
            data: report.data,
            created_at: report.created_at
          });
        
        // Mark as synced
        report.synced = true;
      }
      
      localStorage.setItem('health_reports', JSON.stringify(offlineReports));
      
      toast({
        title: "Reports synced",
        description: `${unsyncedReports.length} reports uploaded to cloud`
      });
      
      loadReports();
    } catch (error) {
      toast({
        title: "Sync failed",
        description: "Will retry when connection improves",
        variant: "destructive"
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const addReport = async () => {
    if (!newReport.title) {
      toast({
        title: "Missing information",
        description: "Please provide a title for the report",
        variant: "destructive"
      });
      return;
    }

    const report: HealthReport = {
      id: crypto.randomUUID(),
      offline_id: crypto.randomUUID(),
      title: newReport.title,
      type: reportType,
      data: newReport.data,
      created_at: new Date().toISOString(),
      synced: false
    };

    try {
      if (isOnline && user) {
        // Save to Supabase when online
        const { error } = await supabase
          .from('health_reports')
          .insert({
            user_id: user.id,
            title: report.title,
            report_type: report.type,
            data: report.data,
            created_at: report.created_at
          });
        
        if (error) throw error;
        report.synced = true;
      }
      
      // Always save offline as backup
      saveReportOffline(report);
      
      setReports(prev => [report, ...prev]);
      setIsAddingReport(false);
      setNewReport({ title: '', data: {} });
      
      toast({
        title: "Report saved",
        description: isOnline ? "Report saved to cloud" : "Report saved offline"
      });
      
    } catch (error) {
      // Save offline if cloud save fails
      saveReportOffline(report);
      setReports(prev => [report, ...prev]);
      
      toast({
        title: "Report saved offline",
        description: "Will sync when connection is restored"
      });
    }
  };

  const exportReports = () => {
    const dataStr = JSON.stringify(reports, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `health_reports_${new Date().toISOString().split('T')[0]}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    toast({
      title: "Reports exported",
      description: "Health reports downloaded as JSON file"
    });
  };

  const renderReportForm = () => {
    switch (reportType) {
      case 'vital_signs':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Blood Pressure (Systolic)</Label>
                <Input
                  type="number"
                  placeholder="120"
                  onChange={(e) => setNewReport(prev => ({
                    ...prev,
                    data: { ...prev.data, blood_pressure_systolic: parseInt(e.target.value) }
                  }))}
                />
              </div>
              <div>
                <Label>Blood Pressure (Diastolic)</Label>
                <Input
                  type="number"
                  placeholder="80"
                  onChange={(e) => setNewReport(prev => ({
                    ...prev,
                    data: { ...prev.data, blood_pressure_diastolic: parseInt(e.target.value) }
                  }))}
                />
              </div>
              <div>
                <Label>Heart Rate (BPM)</Label>
                <Input
                  type="number"
                  placeholder="72"
                  onChange={(e) => setNewReport(prev => ({
                    ...prev,
                    data: { ...prev.data, heart_rate: parseInt(e.target.value) }
                  }))}
                />
              </div>
              <div>
                <Label>Temperature (°F)</Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="98.6"
                  onChange={(e) => setNewReport(prev => ({
                    ...prev,
                    data: { ...prev.data, temperature: parseFloat(e.target.value) }
                  }))}
                />
              </div>
              <div>
                <Label>Weight (kg)</Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="70"
                  onChange={(e) => setNewReport(prev => ({
                    ...prev,
                    data: { ...prev.data, weight: parseFloat(e.target.value) }
                  }))}
                />
              </div>
              <div>
                <Label>Oxygen Saturation (%)</Label>
                <Input
                  type="number"
                  placeholder="98"
                  onChange={(e) => setNewReport(prev => ({
                    ...prev,
                    data: { ...prev.data, oxygen_saturation: parseInt(e.target.value) }
                  }))}
                />
              </div>
            </div>
          </div>
        );
      case 'symptom_report':
        return (
          <div className="space-y-4">
            <div>
              <Label>Symptoms</Label>
              <Textarea
                placeholder="Describe your symptoms..."
                onChange={(e) => setNewReport(prev => ({
                  ...prev,
                  data: { ...prev.data, symptoms: e.target.value }
                }))}
              />
            </div>
            <div>
              <Label>Severity (1-10)</Label>
              <Input
                type="number"
                min="1"
                max="10"
                placeholder="5"
                onChange={(e) => setNewReport(prev => ({
                  ...prev,
                  data: { ...prev.data, severity: parseInt(e.target.value) }
                }))}
              />
            </div>
          </div>
        );
      default:
        return (
          <div>
            <Label>Report Data</Label>
            <Textarea
              placeholder="Enter report details..."
              onChange={(e) => setNewReport(prev => ({
                ...prev,
                data: { description: e.target.value }
              }))}
            />
          </div>
        );
    }
  };

  const getReportIcon = (type: HealthReport['type']) => {
    switch (type) {
      case 'vital_signs': return '🩺';
      case 'symptom_report': return '🤒';
      case 'medication_log': return '💊';
      case 'appointment_summary': return '📅';
      case 'lab_result': return '🧪';
      default: return '📋';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p>Loading health reports...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with sync status */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Health Reports
                {isOnline ? (
                  <Wifi className="w-4 h-4 text-green-500" />
                ) : (
                  <WifiOff className="w-4 h-4 text-red-500" />
                )}
              </CardTitle>
              <CardDescription>
                Track your health data {isOnline ? 'online' : 'offline'}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              {isOnline && (
                <Button
                  variant="outline"
                  onClick={syncOfflineReports}
                  disabled={isSyncing}
                >
                  <Sync className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                  Sync
                </Button>
              )}
              <Button variant="outline" onClick={exportReports}>
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
              <Dialog open={isAddingReport} onOpenChange={setIsAddingReport}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Report
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Add Health Report</DialogTitle>
                    <DialogDescription>
                      Record your health data {isOnline ? '(will sync to cloud)' : '(offline mode)'}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Report Type</Label>
                      <select 
                        className="w-full p-2 border rounded"
                        value={reportType}
                        onChange={(e) => setReportType(e.target.value as HealthReport['type'])}
                      >
                        <option value="vital_signs">Vital Signs</option>
                        <option value="symptom_report">Symptom Report</option>
                        <option value="medication_log">Medication Log</option>
                        <option value="appointment_summary">Appointment Summary</option>
                        <option value="lab_result">Lab Result</option>
                      </select>
                    </div>
                    <div>
                      <Label>Title</Label>
                      <Input
                        value={newReport.title}
                        onChange={(e) => setNewReport(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="e.g., Morning vitals, Headache symptoms"
                      />
                    </div>
                    {renderReportForm()}
                    <Button onClick={addReport} className="w-full">
                      Save Report
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Offline status alert */}
      {!isOnline && (
        <Alert className="border-yellow-200 bg-yellow-50">
          <WifiOff className="h-4 w-4" />
          <AlertDescription>
            You're offline. New reports will be saved locally and synced when connection is restored.
          </AlertDescription>
        </Alert>
      )}

      {/* Reports list */}
      <Tabs defaultValue="all" className="w-full">
        <TabsList>
          <TabsTrigger value="all">All Reports</TabsTrigger>
          <TabsTrigger value="vital_signs">Vital Signs</TabsTrigger>
          <TabsTrigger value="symptoms">Symptoms</TabsTrigger>
          <TabsTrigger value="medication">Medication</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-4">
          {reports.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No health reports yet</p>
                <p className="text-sm mt-2">Add your first report to get started</p>
              </CardContent>
            </Card>
          ) : (
            reports.map((report) => (
              <Card key={report.id || report.offline_id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{getReportIcon(report.type)}</span>
                        <h3 className="font-semibold">{report.title}</h3>
                        <Badge variant={report.synced ? "default" : "outline"}>
                          {report.synced ? "Synced" : "Offline"}
                        </Badge>
                        <Badge variant="outline">
                          {report.type.replace('_', ' ')}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Clock className="w-4 h-4" />
                        {new Date(report.created_at).toLocaleString()}
                      </div>
                      
                      {/* Display report data based on type */}
                      <div className="text-sm">
                        {report.type === 'vital_signs' && (
                          <div className="grid grid-cols-2 gap-2 mt-2">
                            {report.data.blood_pressure_systolic && (
                              <span>BP: {report.data.blood_pressure_systolic}/{report.data.blood_pressure_diastolic}</span>
                            )}
                            {report.data.heart_rate && (
                              <span>HR: {report.data.heart_rate} BPM</span>
                            )}
                            {report.data.temperature && (
                              <span>Temp: {report.data.temperature}°F</span>
                            )}
                            {report.data.weight && (
                              <span>Weight: {report.data.weight} kg</span>
                            )}
                          </div>
                        )}
                        {report.type === 'symptom_report' && (
                          <div>
                            <p><strong>Symptoms:</strong> {report.data.symptoms}</p>
                            {report.data.severity && (
                              <p><strong>Severity:</strong> {report.data.severity}/10</p>
                            )}
                          </div>
                        )}
                        {report.data.description && (
                          <p>{report.data.description}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="vital_signs">
          {reports.filter(r => r.type === 'vital_signs').map(report => (
            <Card key={report.id || report.offline_id}>
              <CardContent className="p-4">
                <h3 className="font-semibold mb-2">{report.title}</h3>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  {report.data.blood_pressure_systolic && (
                    <div>
                      <span className="text-muted-foreground">Blood Pressure:</span>
                      <br />
                      <strong>{report.data.blood_pressure_systolic}/{report.data.blood_pressure_diastolic}</strong>
                    </div>
                  )}
                  {report.data.heart_rate && (
                    <div>
                      <span className="text-muted-foreground">Heart Rate:</span>
                      <br />
                      <strong>{report.data.heart_rate} BPM</strong>
                    </div>
                  )}
                  {report.data.temperature && (
                    <div>
                      <span className="text-muted-foreground">Temperature:</span>
                      <br />
                      <strong>{report.data.temperature}°F</strong>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="symptoms">
          {reports.filter(r => r.type === 'symptom_report').map(report => (
            <Card key={report.id || report.offline_id}>
              <CardContent className="p-4">
                <h3 className="font-semibold mb-2">{report.title}</h3>
                <p className="text-sm">{report.data.symptoms}</p>
                {report.data.severity && (
                  <Badge className="mt-2">Severity: {report.data.severity}/10</Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="medication">
          {reports.filter(r => r.type === 'medication_log').map(report => (
            <Card key={report.id || report.offline_id}>
              <CardContent className="p-4">
                <h3 className="font-semibold mb-2">{report.title}</h3>
                <p className="text-sm">{report.data.description}</p>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
};