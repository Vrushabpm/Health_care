import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Download, Eye, Calendar, User, Activity, Heart, Thermometer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface MedicalRecord {
  id: string;
  title: string;
  description: string;
  record_type: string;
  diagnosis: string;
  prescription: string;
  vital_signs: any;
  attachments: any;
  created_at: string;
  doctor_id: string;
  patient_id: string;
  appointment_id: string;
}

interface VitalSigns {
  temperature?: number;
  blood_pressure_systolic?: number;
  blood_pressure_diastolic?: number;
  heart_rate?: number;
  respiratory_rate?: number;
  oxygen_saturation?: number;
  weight?: number;
  height?: number;
}

export const MedicalRecords = () => {
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchMedicalRecords();
  }, []);

  const fetchMedicalRecords = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('medical_records')
        .select('*')
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setRecords(data || []);
    } catch (error) {
      toast({
        title: "Error fetching records",
        description: "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const downloadRecord = async (recordId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('medical-records', {
        body: {
          action: 'download',
          recordId
        }
      });

      if (error) throw error;

      if (data.success) {
        // Create a download link
        const blob = new Blob([JSON.stringify(data.record, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `medical-record-${recordId}.json`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

        toast({
          title: "Download started",
          description: "Your medical record is being downloaded"
        });
      } else {
        throw new Error(data.error || "Download failed");
      }
    } catch (error) {
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    }
  };

  const getRecordTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case "consultation": return "bg-blue-100 text-blue-800";
      case "prescription": return "bg-green-100 text-green-800";
      case "lab_report": return "bg-purple-100 text-purple-800";
      case "imaging": return "bg-orange-100 text-orange-800";
      case "vaccination": return "bg-yellow-100 text-yellow-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const renderVitalSigns = (vitalSigns: VitalSigns) => {
    if (!vitalSigns) return null;

    const vitals = [
      { label: "Temperature", value: vitalSigns.temperature, unit: "°F", icon: Thermometer },
      { label: "Blood Pressure", value: vitalSigns.blood_pressure_systolic && vitalSigns.blood_pressure_diastolic ? `${vitalSigns.blood_pressure_systolic}/${vitalSigns.blood_pressure_diastolic}` : null, unit: "mmHg", icon: Activity },
      { label: "Heart Rate", value: vitalSigns.heart_rate, unit: "bpm", icon: Heart },
      { label: "Respiratory Rate", value: vitalSigns.respiratory_rate, unit: "/min", icon: Activity },
      { label: "Oxygen Saturation", value: vitalSigns.oxygen_saturation, unit: "%", icon: Activity },
      { label: "Weight", value: vitalSigns.weight, unit: "kg", icon: Activity },
      { label: "Height", value: vitalSigns.height, unit: "cm", icon: Activity }
    ];

    return (
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {vitals.map((vital, index) => vital.value && (
          <div key={index} className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
            <vital.icon className="w-4 h-4 text-primary" />
            <div>
              <div className="text-sm text-muted-foreground">{vital.label}</div>
              <div className="font-medium">{vital.value} {vital.unit}</div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p>Loading medical records...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {records.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <FileText className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-medium mb-2">No Medical Records</h3>
            <p className="text-muted-foreground">Your medical records will appear here after consultations</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {/* Records List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Medical Records ({records.length})
              </CardTitle>
              <CardDescription>
                Your complete medical history and consultation records
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {records.map((record) => (
                  <div key={record.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{record.title}</h3>
                          <Badge className={getRecordTypeColor(record.record_type)}>
                            {record.record_type.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {formatDate(record.created_at)}
                          </div>
                          {record.doctor_id && (
                            <div className="flex items-center gap-1">
                              <User className="w-4 h-4" />
                              Doctor Consultation
                            </div>
                          )}
                        </div>

                        {record.description && (
                          <p className="text-sm text-muted-foreground">{record.description}</p>
                        )}

                        {record.diagnosis && (
                          <div className="text-sm">
                            <strong>Diagnosis:</strong> {record.diagnosis}
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedRecord(record)}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => downloadRecord(record.id)}
                        >
                          <Download className="w-4 h-4 mr-1" />
                          Download
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Record Details Modal */}
          {selectedRecord && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{selectedRecord.title}</CardTitle>
                  <Button variant="outline" onClick={() => setSelectedRecord(null)}>
                    Close
                  </Button>
                </div>
                <CardDescription>
                  {formatDate(selectedRecord.created_at)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="details" className="w-full">
                  <TabsList>
                    <TabsTrigger value="details">Details</TabsTrigger>
                    {selectedRecord.vital_signs && <TabsTrigger value="vitals">Vital Signs</TabsTrigger>}
                    {selectedRecord.prescription && <TabsTrigger value="prescription">Prescription</TabsTrigger>}
                    {selectedRecord.attachments && <TabsTrigger value="attachments">Attachments</TabsTrigger>}
                  </TabsList>

                  <TabsContent value="details" className="space-y-4">
                    {selectedRecord.description && (
                      <div>
                        <h4 className="font-medium mb-2">Description</h4>
                        <p className="text-sm text-muted-foreground">{selectedRecord.description}</p>
                      </div>
                    )}

                    {selectedRecord.diagnosis && (
                      <div>
                        <h4 className="font-medium mb-2">Diagnosis</h4>
                        <p className="text-sm">{selectedRecord.diagnosis}</p>
                      </div>
                    )}
                  </TabsContent>

                  {selectedRecord.vital_signs && (
                    <TabsContent value="vitals" className="space-y-4">
                      <h4 className="font-medium">Vital Signs</h4>
                      {renderVitalSigns(selectedRecord.vital_signs)}
                    </TabsContent>
                  )}

                  {selectedRecord.prescription && (
                    <TabsContent value="prescription" className="space-y-4">
                      <h4 className="font-medium mb-2">Prescription</h4>
                      <div className="bg-muted/50 p-4 rounded-lg">
                        <pre className="text-sm whitespace-pre-wrap">{selectedRecord.prescription}</pre>
                      </div>
                    </TabsContent>
                  )}

                  {selectedRecord.attachments && (
                    <TabsContent value="attachments" className="space-y-4">
                      <h4 className="font-medium mb-2">Attachments</h4>
                      <p className="text-sm text-muted-foreground">Attachment functionality coming soon</p>
                    </TabsContent>
                  )}
                </Tabs>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};