import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob as GenaiBlob } from "@google/genai";
import { Question, UserResponse, Language } from '../types';
import { TRANSLATIONS } from '../constants';
import { generateSpeech } from '../services/geminiService';

// Audio Encoding/Decoding Helpers
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length;
  const buffer = ctx.createBuffer(1, frameCount, 24000);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    channelData[i] = dataInt16[i] / 32768.0;
  }
  return buffer;
}

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

interface VerbalAssessmentScreenProps {
  questions: Question[];
  onFinish: (responses: UserResponse[]) => void;
  language: Language;
  timerInSeconds?: number;
}

type VerbalState = 'idle' | 'speaking' | 'listening' | 'processing';

const VerbalAssessmentScreen: React.FC<VerbalAssessmentScreenProps> = ({ questions, onFinish, language, timerInSeconds }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<UserResponse[]>([]);
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [state, setState] = useState<VerbalState>('idle');
  const [timeLeft, setTimeLeft] = useState(timerInSeconds);

  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const streamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);

  const T = TRANSLATIONS[language];
  const currentQuestion = questions[currentIndex];
  const isLastQuestion = currentIndex === questions.length - 1;

  useEffect(() => {
    if (timeLeft === undefined) return;
    if (timeLeft <= 0) {
      onFinish(responses);
      return;
    }
    const timerId = setInterval(() => {
      setTimeLeft(prevTime => (prevTime ? prevTime - 1 : 0));
    }, 1000);
    return () => clearInterval(timerId);
  }, [timeLeft, onFinish, responses]);

  // Speak the question using TTS
  const speakQuestion = useCallback(async (text: string) => {
    setState('speaking');
    try {
      const base64Audio = await generateSpeech(text);
      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const audioBuffer = await decodeAudioData(decode(base64Audio), audioContextRef.current);
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.onended = () => {
        setState('listening');
      };
      source.start();
    } catch (error) {
      console.error("Speech generation failed:", error);
      setState('idle'); // Fallback state
    }
  }, []);

  // Start the assessment or next question
  useEffect(() => {
    if (questions.length > 0 && state === 'idle' && currentIndex < questions.length) {
      speakQuestion(questions[currentIndex].questionText);
    }
  }, [questions, currentIndex, state, speakQuestion]);

  // Start listening for user's answer
  useEffect(() => {
    if (state !== 'listening') return;
    
    const startTranscription = async () => {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
        inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        const inputAudioContext = inputAudioContextRef.current;
        
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        
        sessionPromiseRef.current = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks: {
                onopen: () => {
                    const source = inputAudioContext.createMediaStreamSource(stream);
                    streamSourceRef.current = source;
                    const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                    scriptProcessorRef.current = scriptProcessor;

                    scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                        const l = inputData.length;
                        const int16 = new Int16Array(l);
                        for (let i = 0; i < l; i++) {
                          int16[i] = inputData[i] * 32768;
                        }

                        const pcmBlob: GenaiBlob = {
                            data: encode(new Uint8Array(int16.buffer)),
                            mimeType: 'audio/pcm;rate=16000',
                        };
                        sessionPromiseRef.current?.then((session) => {
                            session.sendRealtimeInput({ media: pcmBlob });
                        });
                    };
                    source.connect(scriptProcessor);
                    const gainNode = inputAudioContext.createGain();
                    gainNode.gain.setValueAtTime(0, inputAudioContext.currentTime);
                    scriptProcessor.connect(gainNode);
                    gainNode.connect(inputAudioContext.destination);
                },
                onmessage: (message: LiveServerMessage) => {
                    if (message.serverContent?.inputTranscription) {
                        const text = message.serverContent.inputTranscription.text;
                        setCurrentTranscript(prev => prev + text);
                    }
                },
                onerror: (e: ErrorEvent) => console.error('Live API Error:', e),
                onclose: (e: CloseEvent) => console.log('Live API Closed'),
            },
            config: {
                responseModalities: [Modality.AUDIO],
                inputAudioTranscription: {},
            },
        });
    };

    startTranscription().catch(err => {
      console.error("Could not start transcription:", err);
    });

    return () => {
      sessionPromiseRef.current?.then(session => session.close());
      scriptProcessorRef.current?.disconnect();
      streamSourceRef.current?.disconnect();
      mediaStreamRef.current?.getTracks().forEach(track => track.stop());
      inputAudioContextRef.current?.close();
      sessionPromiseRef.current = null;
    };
  }, [state]);

  const handleSubmitAnswer = () => {
    setState('processing');
    const newResponses = [...responses, { questionIndex: currentIndex, selectedAnswer: currentTranscript.trim() }];
    setResponses(newResponses);
    setCurrentTranscript('');

    if (isLastQuestion) {
      onFinish(newResponses);
    } else {
      setCurrentIndex(currentIndex + 1);
      setState('idle');
    }
  };

  const handleEndExam = () => {
    const currentResponses = currentTranscript.trim() ? [...responses, { questionIndex: currentIndex, selectedAnswer: currentTranscript.trim() }] : responses;
    onFinish(currentResponses);
  };
  
  const formatTime = (seconds: number) => {
    if (seconds < 0) return '00:00';
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  };

  const progressPercentage = ((currentIndex + 1) / questions.length) * 100;

  if (!currentQuestion) return null;

  return (
    <div className="flex flex-col h-full animate-fade-in">
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2 text-sm text-gray-600">
           <span>{T.question} {currentIndex + 1} {T.of} {questions.length}</span>
           {timeLeft !== undefined && (
             <div className="flex items-center gap-2 text-base font-semibold text-red-600 tabular-nums bg-red-100/80 px-3 py-1 rounded-full">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                 <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.414-1.415L11 9.586V6z" clipRule="evenodd" />
               </svg>
               <span>{formatTime(timeLeft)}</span>
             </div>
          )}
          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${currentQuestion.type === 'Technical' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}`}>
            {currentQuestion.type}
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2.5">
          <div className="bg-gradient-to-r from-green-400 to-green-600 h-2.5 rounded-full" style={{ width: `${progressPercentage}%`, transition: 'width 0.5s ease-in-out' }}></div>
        </div>
      </div>

      <div className="flex-grow flex flex-col">
        <h2 className="text-2xl font-semibold text-gray-800 mb-6 leading-relaxed">{currentQuestion.questionText}</h2>
        
        <div className="flex-grow p-4 border-2 border-dashed rounded-lg flex flex-col items-center justify-center text-gray-500 bg-gray-50/50">
          {state === 'speaking' && <p className="text-lg">{T.aiIsSpeaking}</p>}
          {state === 'listening' && (
              <div className="text-center">
                  <div className="relative mb-4">
                      <div className="absolute -inset-2 bg-green-200 rounded-full animate-pulse"></div>
                      <div className="relative w-16 h-16 bg-green-500 rounded-full flex items-center justify-center">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M7 4a3 3 0 016 0v6a3 3 0 11-6 0V4z" />
                              <path d="M5.5 4.5a2.5 2.5 0 015 0V10a2.5 2.5 0 01-5 0V4.5z" />
                              <path d="M10 12a4 4 0 00-4 4v1a1 1 0 001 1h6a1 1 0 001-1v-1a4 4 0 00-4-4z" />
                          </svg>
                      </div>
                  </div>
                  <p className="font-semibold text-green-600 mb-2">{T.listening}</p>
                  <p className="text-lg text-gray-800 min-h-[28px]">{currentTranscript}</p>
              </div>
          )}
           {state === 'processing' && <p className="text-lg">Processing answer...</p>}
        </div>
      </div>
      
      <div className="mt-8">
        <button
          onClick={handleSubmitAnswer}
          disabled={state !== 'listening' || !currentTranscript}
          className="w-full bg-green-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-green-700 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          {T.submitAnswer}
        </button>
         <div className="mt-4 text-center">
          <button onClick={handleEndExam} className="text-sm text-gray-500 hover:text-red-600 hover:underline transition-colors duration-200">
            {T.endExam}
          </button>
        </div>
      </div>
    </div>
  );
};

export default VerbalAssessmentScreen;