import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Mic, MicOff, Phone, PhoneOff, Volume2, VolumeX, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface VoiceCallSession {
  id: string;
  status: 'connecting' | 'connected' | 'speaking' | 'listening' | 'ended';
  startTime: Date;
  duration: number;
}

export const VoiceConsultation = () => {
  const [isCallActive, setIsCallActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [session, setSession] = useState<VoiceCallSession | null>(null);
  const [transcript, setTranscript] = useState<string[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  
  const { user } = useAuth();
  const { toast } = useToast();
  
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  const cleanup = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  };

  const startVoiceCall = async () => {
    try {
      setConnectionStatus('connecting');
      
      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 24000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      
      streamRef.current = stream;
      
      // Initialize audio context
      audioContextRef.current = new AudioContext({ sampleRate: 24000 });
      
      // Create WebSocket connection to our realtime voice function
      const wsUrl = `wss://tsnbzmukdqzjhnavesaz.functions.supabase.co/realtime-voice`;
      wsRef.current = new WebSocket(wsUrl);
      
      wsRef.current.onopen = () => {
        setConnectionStatus('connected');
        setIsCallActive(true);
        setSession({
          id: crypto.randomUUID(),
          status: 'connected',
          startTime: new Date(),
          duration: 0
        });
        
        toast({
          title: "Voice call connected",
          description: "You can now speak with the AI healthcare assistant"
        });
        
        // Send initial configuration
        wsRef.current?.send(JSON.stringify({
          type: 'session_config',
          config: {
            voice: 'alloy',
            language: 'en',
            instructions: 'You are a helpful healthcare AI assistant. Provide medical guidance, but always remind users to consult with healthcare professionals for serious concerns.'
          }
        }));
      };
      
      wsRef.current.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleWebSocketMessage(data);
      };
      
      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        toast({
          title: "Connection error",
          description: "Failed to connect to voice service",
          variant: "destructive"
        });
        endVoiceCall();
      };
      
      wsRef.current.onclose = () => {
        setConnectionStatus('disconnected');
        setIsCallActive(false);
      };
      
      // Set up audio processing
      setupAudioProcessing(stream);
      
    } catch (error) {
      console.error('Error starting voice call:', error);
      toast({
        title: "Microphone access required",
        description: "Please allow microphone access to use voice consultation",
        variant: "destructive"
      });
      setConnectionStatus('disconnected');
    }
  };

  const setupAudioProcessing = (stream: MediaStream) => {
    if (!audioContextRef.current) return;
    
    const source = audioContextRef.current.createMediaStreamSource(stream);
    const processor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
    
    processor.onaudioprocess = (e) => {
      if (!isMuted && wsRef.current?.readyState === WebSocket.OPEN) {
        const inputData = e.inputBuffer.getChannelData(0);
        
        // Convert to PCM16 and encode to base64
        const int16Array = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        
        const uint8Array = new Uint8Array(int16Array.buffer);
        let binary = '';
        for (let i = 0; i < uint8Array.length; i += 0x8000) {
          const chunk = uint8Array.subarray(i, Math.min(i + 0x8000, uint8Array.length));
          binary += String.fromCharCode.apply(null, Array.from(chunk));
        }
        
        const base64Audio = btoa(binary);
        
        wsRef.current?.send(JSON.stringify({
          type: 'audio_input',
          audio: base64Audio
        }));
        
        // Simple voice activity detection
        const volume = Math.sqrt(inputData.reduce((sum, sample) => sum + sample * sample, 0) / inputData.length);
        setIsListening(volume > 0.01);
      }
    };
    
    source.connect(processor);
    processor.connect(audioContextRef.current.destination);
  };

  const handleWebSocketMessage = (data: any) => {
    switch (data.type) {
      case 'audio_output':
        playAudioData(data.audio);
        setIsSpeaking(true);
        break;
      case 'audio_output_done':
        setIsSpeaking(false);
        break;
      case 'transcript':
        if (data.text) {
          setTranscript(prev => [...prev, `${data.speaker}: ${data.text}`]);
        }
        break;
      case 'error':
        toast({
          title: "Voice call error",
          description: data.message || "An error occurred during the call",
          variant: "destructive"
        });
        break;
    }
  };

  const playAudioData = async (base64Audio: string) => {
    if (!audioContextRef.current) return;
    
    try {
      // Decode base64 to audio buffer
      const binaryString = atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      
      // Convert PCM16 to audio buffer and play
      const audioBuffer = await audioContextRef.current.decodeAudioData(bytes.buffer);
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.start(0);
      
    } catch (error) {
      console.error('Error playing audio:', error);
    }
  };

  const endVoiceCall = () => {
    cleanup();
    setIsCallActive(false);
    setConnectionStatus('disconnected');
    setSession(null);
    setTranscript([]);
    setIsListening(false);
    setIsSpeaking(false);
    
    toast({
      title: "Voice call ended",
      description: "The consultation has been completed"
    });
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    toast({
      title: isMuted ? "Microphone unmuted" : "Microphone muted",
      description: isMuted ? "You can now speak" : "Your microphone is muted"
    });
  };

  return (
    <div className="space-y-6">
      {/* Call Status */}
      {isCallActive && (
        <Alert className="border-primary/20 bg-primary/5">
          <Phone className="h-4 w-4" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <div>
                <strong>Voice Consultation Active</strong>
                <p className="text-sm mt-1">
                  Status: {connectionStatus === 'connected' ? 
                    (isSpeaking ? 'AI Speaking' : isListening ? 'Listening' : 'Ready') : 
                    'Connecting...'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isListening && (
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    <span className="text-xs text-green-700">Listening</span>
                  </div>
                )}
                {isSpeaking && (
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                    <span className="text-xs text-blue-700">AI Speaking</span>
                  </div>
                )}
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Voice Call Interface */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="w-5 h-5" />
            AI Voice Consultation
          </CardTitle>
          <CardDescription>
            Speak directly with our AI healthcare assistant for immediate guidance
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isCallActive ? (
            <div className="text-center py-8">
              <div className="w-20 h-20 bg-gradient-to-br from-primary to-secondary rounded-full flex items-center justify-center mx-auto mb-6">
                <Mic className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Start Voice Consultation</h3>
              <p className="text-muted-foreground mb-6">
                Click below to begin a voice conversation with our AI healthcare assistant
              </p>
              <Button 
                onClick={startVoiceCall}
                disabled={connectionStatus === 'connecting'}
                className="bg-gradient-to-r from-primary to-secondary hover:opacity-90"
              >
                {connectionStatus === 'connecting' ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <Phone className="w-4 h-4 mr-2" />
                    Start Voice Call
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Call Controls */}
              <div className="flex justify-center gap-4">
                <Button
                  variant={isMuted ? "destructive" : "outline"}
                  size="lg"
                  onClick={toggleMute}
                  className="w-16 h-16 rounded-full"
                >
                  {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                </Button>
                
                <Button
                  variant="destructive"
                  size="lg"
                  onClick={endVoiceCall}
                  className="w-16 h-16 rounded-full"
                >
                  <PhoneOff className="w-6 h-6" />
                </Button>
              </div>
              
              {/* Transcript */}
              {transcript.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Conversation</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {transcript.map((message, index) => (
                        <div key={index} className="text-sm">
                          <strong>{message.split(':')[0]}:</strong> {message.split(':').slice(1).join(':')}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Voice Call Tips */}
      <Card>
        <CardHeader>
          <CardTitle>Voice Consultation Tips</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">1</div>
            <p className="text-sm">Speak clearly and wait for the AI to finish responding</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">2</div>
            <p className="text-sm">Describe your symptoms in detail for better assistance</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold">3</div>
            <p className="text-sm">Remember: This is guidance only, consult a doctor for serious concerns</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};