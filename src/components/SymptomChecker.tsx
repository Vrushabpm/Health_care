import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Stethoscope, AlertTriangle, CheckCircle, Clock, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface SymptomAnalysis {
  severity_level: "low" | "medium" | "high" | "emergency";
  possible_conditions: string[];
  recommendations: string[];
  warning_signs: string[];
  seek_immediate_care: string;
  followup_needed: boolean;
}

export const SymptomChecker = () => {
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [currentSymptom, setCurrentSymptom] = useState("");
  const [additionalInfo, setAdditionalInfo] = useState("");
  const [analysis, setAnalysis] = useState<SymptomAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const addSymptom = () => {
    if (currentSymptom.trim() && !symptoms.includes(currentSymptom.trim())) {
      setSymptoms([...symptoms, currentSymptom.trim()]);
      setCurrentSymptom("");
    }
  };

  const removeSymptom = (symptom: string) => {
    setSymptoms(symptoms.filter(s => s !== symptom));
  };

  const analyzeSymptoms = async () => {
    if (symptoms.length === 0) {
      toast({
        title: "No symptoms provided",
        description: "Please add at least one symptom to analyze",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    console.log("Starting symptom analysis with:", { symptoms, additionalInfo });
    
    try {
      const { data, error } = await supabase.functions.invoke('ai-symptom-checker', {
        body: { symptoms, additionalInfo }
      });

      console.log("Symptom checker response:", { data, error });

      if (error) throw error;

      if (data.success) {
        setAnalysis(data.analysis);
        toast({
          title: "Analysis complete",
          description: "Your symptom analysis is ready"
        });
      } else {
        throw new Error(data.error || "Analysis failed");
      }
    } catch (error) {
      console.error("Symptom analysis error:", error);
      toast({
        title: "Analysis failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "low": return "text-green-600 bg-green-50";
      case "medium": return "text-yellow-600 bg-yellow-50";
      case "high": return "text-orange-600 bg-orange-50";
      case "emergency": return "text-red-600 bg-red-50";
      default: return "text-gray-600 bg-gray-50";
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "low": return <CheckCircle className="w-4 h-4" />;
      case "medium": return <Clock className="w-4 h-4" />;
      case "high": return <AlertTriangle className="w-4 h-4" />;
      case "emergency": return <AlertTriangle className="w-4 h-4" />;
      default: return <Stethoscope className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5" />
            AI Symptom Checker
          </CardTitle>
          <CardDescription>
            Get preliminary health insights designed for rural healthcare access
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Symptom Input */}
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Enter a symptom (e.g., headache, fever, cough)"
                value={currentSymptom}
                onChange={(e) => setCurrentSymptom(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && addSymptom()}
              />
              <Button onClick={addSymptom} disabled={!currentSymptom.trim()}>
                Add
              </Button>
            </div>

            {/* Symptoms List */}
            {symptoms.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {symptoms.map((symptom, index) => (
                  <Badge key={index} variant="secondary" className="flex items-center gap-1">
                    {symptom}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-4 w-4 p-0 hover:bg-destructive hover:text-destructive-foreground"
                      onClick={() => removeSymptom(symptom)}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </Badge>
                ))}
              </div>
            )}

            {/* Additional Information */}
            <Textarea
              placeholder="Additional information (age, duration, severity, other relevant details)"
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
              rows={3}
            />

            <Button 
              onClick={analyzeSymptoms} 
              disabled={symptoms.length === 0 || isLoading}
              className="w-full"
            >
              {isLoading ? "Analyzing..." : "Analyze Symptoms"}
            </Button>
          </div>

          {/* Analysis Results */}
          {analysis && (
            <div className="space-y-4 border-t pt-6">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-semibold">Analysis Results</h3>
                <Badge className={`flex items-center gap-1 ${getSeverityColor(analysis.severity_level)}`}>
                  {getSeverityIcon(analysis.severity_level)}
                  {analysis.severity_level.toUpperCase()}
                </Badge>
              </div>

              {/* Emergency Alert */}
              {analysis.severity_level === "emergency" && (
                <Alert className="border-red-200 bg-red-50">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-800">
                    <strong>Seek immediate medical attention!</strong> {analysis.seek_immediate_care}
                  </AlertDescription>
                </Alert>
              )}

              {/* Possible Conditions */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Possible Conditions</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1">
                    {analysis.possible_conditions.map((condition, index) => (
                      <li key={index} className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                        {condition}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              {/* Recommendations */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Recommendations</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1">
                    {analysis.recommendations.map((rec, index) => (
                      <li key={index} className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                        {rec}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              {/* Warning Signs */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Warning Signs to Watch</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1">
                    {analysis.warning_signs.map((sign, index) => (
                      <li key={index} className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-orange-600 flex-shrink-0" />
                        {sign}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              {/* Next Steps */}
              <Alert>
                <AlertDescription>
                  <strong>Important:</strong> This is a preliminary assessment only. 
                  {analysis.followup_needed && " Professional medical consultation is recommended."}
                  {" "}Always consult with a healthcare provider for proper diagnosis and treatment.
                </AlertDescription>
              </Alert>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};