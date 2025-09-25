import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  const { headers } = req;
  const upgradeHeader = headers.get("upgrade") || "";

  if (upgradeHeader.toLowerCase() !== "websocket") {
    return new Response("Expected WebSocket connection", { 
      status: 400,
      headers: corsHeaders 
    });
  }

  const { socket, response } = Deno.upgradeWebSocket(req);
  
  // OpenAI Realtime API WebSocket connection
  let openAISocket: WebSocket | null = null;
  let sessionActive = false;

  socket.onopen = async () => {
    console.log("Client WebSocket connected");
    
    try {
      // Connect to OpenAI Realtime API
      openAISocket = new WebSocket("wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-10-01", {
        headers: {
          "Authorization": `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
          "OpenAI-Beta": "realtime=v1"
        }
      });

      openAISocket.onopen = () => {
        console.log("Connected to OpenAI Realtime API");
        sessionActive = true;
        
        // Send session configuration
        openAISocket?.send(JSON.stringify({
          type: "session.update",
          session: {
            modalities: ["text", "audio"],
            instructions: "You are a helpful healthcare AI assistant. Provide medical guidance, but always remind users to consult with healthcare professionals for serious concerns. Keep responses concise and empathetic.",
            voice: "alloy",
            input_audio_format: "pcm16",
            output_audio_format: "pcm16",
            input_audio_transcription: {
              model: "whisper-1"
            },
            turn_detection: {
              type: "server_vad",
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 1000
            },
            temperature: 0.7,
            max_response_output_tokens: 500
          }
        }));
      };

      openAISocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        console.log("OpenAI message:", data.type);
        
        // Forward relevant messages to client
        switch (data.type) {
          case 'session.created':
          case 'session.updated':
            socket.send(JSON.stringify({
              type: 'session_ready',
              message: 'Voice assistant is ready'
            }));
            break;
            
          case 'response.audio.delta':
            socket.send(JSON.stringify({
              type: 'audio_output',
              audio: data.delta
            }));
            break;
            
          case 'response.audio.done':
            socket.send(JSON.stringify({
              type: 'audio_output_done'
            }));
            break;
            
          case 'response.audio_transcript.delta':
            socket.send(JSON.stringify({
              type: 'transcript',
              text: data.delta,
              speaker: 'assistant'
            }));
            break;
            
          case 'conversation.item.input_audio_transcription.completed':
            socket.send(JSON.stringify({
              type: 'transcript',
              text: data.transcript,
              speaker: 'user'
            }));
            break;
            
          case 'error':
            console.error("OpenAI error:", data);
            socket.send(JSON.stringify({
              type: 'error',
              message: data.error?.message || 'Unknown error occurred'
            }));
            break;
        }
      };

      openAISocket.onerror = (error) => {
        console.error("OpenAI WebSocket error:", error);
        socket.send(JSON.stringify({
          type: 'error',
          message: 'Connection to voice service failed'
        }));
      };

      openAISocket.onclose = () => {
        console.log("OpenAI WebSocket closed");
        sessionActive = false;
        socket.send(JSON.stringify({
          type: 'session_ended'
        }));
      };

    } catch (error) {
      console.error("Error connecting to OpenAI:", error);
      socket.send(JSON.stringify({
        type: 'error',
        message: 'Failed to initialize voice service'
      }));
    }
  };

  socket.onmessage = (event) => {
    if (!sessionActive || !openAISocket) return;
    
    try {
      const data = JSON.parse(event.data);
      console.log("Client message:", data.type);
      
      switch (data.type) {
        case 'audio_input':
          // Forward audio input to OpenAI
          openAISocket.send(JSON.stringify({
            type: 'input_audio_buffer.append',
            audio: data.audio
          }));
          break;
          
        case 'session_config':
          // Update session configuration
          if (data.config) {
            openAISocket.send(JSON.stringify({
              type: 'session.update',
              session: {
                ...data.config,
                modalities: ["text", "audio"],
                input_audio_format: "pcm16",
                output_audio_format: "pcm16"
              }
            }));
          }
          break;
          
        case 'text_input':
          // Send text message
          openAISocket.send(JSON.stringify({
            type: 'conversation.item.create',
            item: {
              type: 'message',
              role: 'user',
              content: [
                {
                  type: 'input_text',
                  text: data.text
                }
              ]
            }
          }));
          
          openAISocket.send(JSON.stringify({
            type: 'response.create'
          }));
          break;
      }
    } catch (error) {
      console.error("Error processing client message:", error);
      socket.send(JSON.stringify({
        type: 'error',
        message: 'Error processing your message'
      }));
    }
  };

  socket.onclose = () => {
    console.log("Client WebSocket disconnected");
    if (openAISocket) {
      openAISocket.close();
    }
  };

  socket.onerror = (error) => {
    console.error("Client WebSocket error:", error);
    if (openAISocket) {
      openAISocket.close();
    }
  };

  return response;
});