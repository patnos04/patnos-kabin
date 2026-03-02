
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, RotateCcw, Activity, Heart, Thermometer, Info, AlertCircle, Zap, CheckCircle2, Lightbulb } from 'lucide-react';
import PulseChart from './components/PulseChart';
import { AppState, PPGDataPoint, HealthMetrics, Language } from './types';
import { analyzePPGData } from './services/geminiService';

const FPS = 30;
const DURATION_SECONDS = 10;
const MAX_SAMPLES = FPS * DURATION_SECONDS;

const LOGO_URL = "https://static.wixstatic.com/media/7e2174_63be697a3dd64d06b050165599965a9a~mv2.png";

const translations = {
  tr: {
    appName: "Patnos Sağlık Kabini",
    madeBy: "İzmir Patnoslular Derneği Yapımıdır",
    subtitle: "Gelişmiş Biyometrik Ölçüm Sistemi",
    biometricFlow: "Canlı Veri Analizi",
    readyTitle: "Ölçüme Hazır mısınız?",
    readyDesc: "Parmağınızı kameranın ve flaşın üzerine tamamen kapatın. 10 saniye boyunca hareketsiz kalın.",
    startBtn: "Analizi Başlat",
    scanning: "TARANIYOR",
    signalQuality: "Sinyal Kalitesi",
    analyzingTitle: "Yapay Zeka İnceliyor",
    analyzingDesc: "Gemini AI, kan akışındaki mikro değişimleri ve tansiyon verilerini hesaplıyor...",
    healthReport: "Analiz Sonuçları",
    heartRate: "Nabız (BPM)",
    bloodPressure: "Kan Basıncı",
    beatsPerMin: "Atım/Dak",
    aiAnalysis: "Uzman Yapay Zeka Görüşü",
    recommendations: "Tavsiye Notları",
    confidence: "Analiz Güvenilirliği",
    newScan: "Yeni Bir Ölçüm Yap",
    noDataTitle: "Veri Bekleniyor",
    noDataDesc: "Sonuçları görmek için lütfen 10 saniyelik taramayı başlatın.",
    disclaimer: "ÖNEMLİ UYARI: Bu uygulama tıbbi bir cihaz değildir. Verilen değerler tahmini olup teşhis amacı taşımaz. Sağlık sorunlarınız için mutlaka bir doktora danışın.",
    errorTitle: "Ölçüm Hatası",
    errorDesc: "Sinyal alınamadı. Lütfen parmağınızın kamerayı ve ışığı tamamen kapattığından emin olun.",
    retry: "Tekrar Dene",
    flashActive: "IŞIK AKTİF"
  },
  ku: {
    appName: "Kaba Tenduristiyê ya Patnosê",
    madeBy: "Berhemê Komeleya Patnosiyên Îzmîrê ye",
    subtitle: "Sîstema Pîvandina Biyometrîk",
    biometricFlow: "Analîza Daneyên Zindî",
    readyTitle: "Ma Tu Amade yî?",
    readyDesc: "Tiliya xwe bi temamî deyne ser kamera û fenerê. 10 saniye bê tevger bimîne.",
    startBtn: "Analîzê Destpê Bike",
    scanning: "TÊ SKAN KIRIN",
    signalQuality: "Kalîteya Sînyalê",
    analyzingTitle: "Zîrekiya Destkird Lêkolîn Dike",
    analyzingDesc: "Gemini AI, guherînên mîkro yên di herikîna xwînê de hesab dike...",
    healthReport: "Encamên Analîzê",
    heartRate: "Lêdana Dil (BPM)",
    bloodPressure: "Tansiyona Xwînê",
    beatsPerMin: "Lêdan/Deqe",
    aiAnalysis: "Nêrîna Zîrekiya Destkird",
    recommendations: "Nîşeyên Şîretê",
    confidence: "Baweriya Analîzê",
    newScan: "Pîvandinê Nû Bike",
    noDataTitle: "Dane Tên Payîn",
    noDataDesc: "Ji bo dîtina encaman, ji kerema xwe skankirina 10 saniyeyî destpê bike.",
    disclaimer: "HİŞYARIYA GIRÎNG: Ev sepan amûreke bijîşkî nîne. Nirxên hatî dayîn texmînî ne. Ji bo pirsgirêkên tenduristiyê serî li bijîşkekî bidin.",
    errorTitle: "Şaşiya Pîvandinê",
    errorDesc: "Sînyal nehat girtin. Ji kerema xwe bawer be ku tiliya te li ser kamerayê ye.",
    retry: "Dîsa Biceribîne",
    flashActive: "FENER VEKIRIYE"
  }
};

const App: React.FC = () => {
  const [language, setLanguage] = useState<Language>('tr');
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [ppgData, setPpgData] = useState<PPGDataPoint[]>([]);
  const [metrics, setMetrics] = useState<HealthMetrics | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [hasTorch, setHasTorch] = useState(false);

  const t = translations[language];

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef<number>();
  const samplesRef = useRef<number[]>([]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
    }
  }, []);

  const processFrame = useCallback(() => {
    if (appState !== AppState.RECORDING || !videoRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    let rSum = 0;
    for (let i = 0; i < data.length; i += 4) {
      rSum += data[i]; 
    }
    const rAvg = rSum / (data.length / 4);

    samplesRef.current.push(rAvg);
    const newPoint = { time: Date.now(), intensity: rAvg };
    setPpgData(prev => [...prev, newPoint].slice(-100));

    const currentCount = samplesRef.current.length;
    setProgress(Math.min((currentCount / MAX_SAMPLES) * 100, 100));

    if (currentCount >= MAX_SAMPLES) {
      handleCompleteRecording();
    } else {
      requestRef.current = requestAnimationFrame(processFrame);
    }
  }, [appState]);

  const handleCompleteRecording = async () => {
    setAppState(AppState.ANALYZING);
    stopCamera();
    
    try {
      const results = await analyzePPGData(samplesRef.current, language);
      setMetrics(results);
      setAppState(AppState.COMPLETED);
    } catch (err) {
      console.error(err);
      setErrorMessage(t.errorDesc);
      setAppState(AppState.ERROR);
    }
  };

  const startRecording = async () => {
    try {
      setErrorMessage(null);
      setMetrics(null);
      setPpgData([]);
      samplesRef.current = [];
      setProgress(0);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 128 },
          height: { ideal: 128 },
          frameRate: { ideal: FPS }
        }
      });

      streamRef.current = stream;
      const videoTrack = stream.getVideoTracks()[0];
      
      try {
        const capabilities = videoTrack.getCapabilities() as any;
        if (capabilities.torch) {
          setHasTorch(true);
          await videoTrack.applyConstraints({
            advanced: [{ torch: true }]
          } as any);
        }
      } catch (torchErr) {
        console.warn("Torch not supported", torchErr);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setAppState(AppState.RECORDING);
        };
      }
    } catch (err) {
      setErrorMessage(t.errorDesc);
      setAppState(AppState.ERROR);
    }
  };

  useEffect(() => {
    if (appState === AppState.RECORDING) {
      requestRef.current = requestAnimationFrame(processFrame);
    }
    return () => stopCamera();
  }, [appState, processFrame, stopCamera]);

  const reset = () => {
    setAppState(AppState.IDLE);
    setMetrics(null);
    setErrorMessage(null);
    setPpgData([]);
    samplesRef.current = [];
    setProgress(0);
    stopCamera();
  };

  return (
    <div className="min-h-screen bg-[#020408] text-slate-100 p-3 md:p-8 flex flex-col items-center">
      {/* Header - Mobile Optimized */}
      <header className="w-full max-w-4xl flex flex-col items-center mb-6 md:mb-10 border-b border-white/10 pb-6 md:pb-10 gap-6 md:gap-8">
        <div className="flex flex-col items-center w-full gap-4 md:gap-6">
          <div className="relative group">
            <div className="absolute inset-0 bg-rose-500/20 blur-xl rounded-full scale-125 group-hover:bg-rose-500/30 transition-all duration-500"></div>
            <img 
              src={LOGO_URL} 
              alt="Logo" 
              className="w-16 h-16 md:w-28 md:h-28 object-contain relative z-10 transition-transform duration-500 hover:scale-105"
            />
          </div>
          
          <div className="w-full text-center space-y-2 md:space-y-3">
            <h1 className="text-2xl md:text-5xl font-black text-white tracking-tighter uppercase italic drop-shadow-[0_0_20px_rgba(255,255,255,0.1)]">
              {t.appName}
            </h1>
            
            <div className="flex items-center w-full max-w-2xl mx-auto gap-2 md:gap-8 px-2">
              <div className="h-[1px] md:h-[2px] flex-1 bg-gradient-to-r from-transparent via-rose-500/50 to-rose-500"></div>
              <p className="text-rose-500 text-[10px] md:text-sm font-black tracking-[0.1em] md:tracking-[0.2em] uppercase whitespace-nowrap italic">
                {t.madeBy}
              </p>
              <div className="h-[1px] md:h-[2px] flex-1 bg-gradient-to-l from-transparent via-rose-500/50 to-rose-500"></div>
            </div>
            
            <p className="text-slate-500 text-[9px] md:text-xs uppercase tracking-[0.3em] font-bold opacity-60">
              {t.subtitle}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 shadow-lg">
            <button 
              onClick={() => setLanguage('tr')}
              className={`px-3 py-2 md:px-5 md:py-2.5 rounded-lg text-[10px] font-black transition-all ${language === 'tr' ? 'bg-rose-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            >
              TÜRKÇE
            </button>
            <button 
              onClick={() => setLanguage('ku')}
              className={`px-3 py-2 md:px-5 md:py-2.5 rounded-lg text-[10px] font-black transition-all ${language === 'ku' ? 'bg-rose-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            >
              KURDÎ
            </button>
          </div>
          
          <button 
            onClick={reset}
            className="p-2 md:p-3.5 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 shadow-lg active:scale-95 transition-all"
          >
            <RotateCcw className="w-4 h-4 md:w-5 md:h-5 text-slate-400" />
          </button>
        </div>
      </header>

      <main className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 mb-12">
        <div className="lg:col-span-7 flex flex-col gap-5 md:gap-6">
          <div className="bg-slate-900/40 border border-white/10 rounded-2xl md:rounded-[2rem] overflow-hidden shadow-2xl backdrop-blur-md">
            <div className="p-4 md:p-6 border-b border-white/5 flex items-center justify-between bg-white/5">
              <span className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.biometricFlow}</span>
              {appState === AppState.RECORDING && (
                <div className="flex items-center gap-2 px-2 py-0.5 md:px-3 md:py-1 bg-rose-500/20 rounded-full border border-rose-500/40">
                  <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-ping"></span>
                  <span className="text-[9px] font-black text-rose-500 uppercase tracking-wider">LIVE</span>
                </div>
              )}
            </div>

            <div className="relative aspect-video bg-black flex items-center justify-center group overflow-hidden">
              <video 
                ref={videoRef} 
                playsInline 
                muted 
                className={`w-full h-full object-cover grayscale brightness-110 contrast-125 transition-opacity duration-1000 ${appState === AppState.RECORDING ? 'opacity-70' : 'opacity-20'}`}
              />
              <canvas ref={canvasRef} width="64" height="64" className="hidden" />
              
              {appState === AppState.IDLE && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                  <div className="w-16 h-16 md:w-24 md:h-24 bg-rose-600/10 rounded-2xl md:rounded-[2.5rem] flex items-center justify-center mb-4 md:mb-6 border border-rose-500/30">
                    <Heart className="w-8 h-8 md:w-12 md:h-12 text-rose-500 animate-pulse" />
                  </div>
                  <h3 className="text-xl md:text-2xl font-black mb-2 tracking-tight text-white uppercase italic">{t.readyTitle}</h3>
                  <p className="text-xs md:text-sm text-slate-400 max-w-[280px] md:max-w-[320px] mb-6 md:mb-8 leading-relaxed font-medium">
                    {t.readyDesc}
                  </p>
                  <button 
                    onClick={startRecording}
                    className="group relative bg-rose-600 hover:bg-rose-500 text-white font-black py-4 px-10 md:py-5 md:px-12 rounded-xl md:rounded-2xl shadow-xl transition-all active:scale-95 flex items-center gap-3 uppercase tracking-widest text-[10px] md:text-xs"
                  >
                    <Play className="w-3 h-3 md:w-4 md:h-4 fill-current" /> {t.startBtn}
                  </button>
                </div>
              )}

              {appState === AppState.RECORDING && (
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                   <div className="text-4xl md:text-7xl font-black text-white/5 select-none tracking-[0.3em] md:tracking-[0.5em] italic">{t.scanning}</div>
                   <div className="absolute bottom-6 left-6 right-6 md:bottom-12 md:left-12 md:right-12">
                    <div className="flex justify-between items-end mb-2 md:mb-4">
                      <div className="space-y-1">
                         <p className="text-[8px] md:text-[10px] font-black text-rose-500 uppercase tracking-widest">{t.signalQuality}</p>
                         <div className="flex gap-0.5 md:gap-1">
                            {[1,2,3,4,5].map(i => <div key={i} className="w-4 h-1 md:w-5 md:h-1.5 bg-rose-500 rounded-full shadow-[0_0_10px_rgba(225,29,72,0.4)]" />)}
                         </div>
                      </div>
                      <span className="text-2xl md:text-4xl font-black text-white italic tabular-nums">{Math.round(progress)}%</span>
                    </div>
                    <div className="h-2 md:h-3 w-full bg-white/5 rounded-full overflow-hidden border border-white/10 p-[0.5px]">
                      <div 
                        className="h-full bg-gradient-to-r from-rose-700 via-rose-500 to-rose-400 rounded-full transition-all duration-100 ease-linear shadow-[0_0_15px_rgba(225,29,72,0.5)]"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {appState === AppState.ANALYZING && (
                <div className="absolute inset-0 bg-[#020408]/95 backdrop-blur-xl flex flex-col items-center justify-center text-center p-6">
                  <div className="relative w-20 h-20 md:w-28 md:h-28 mb-6 md:mb-8">
                    <div className="absolute inset-0 border-4 border-rose-500/10 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-rose-500 rounded-full border-t-transparent animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Activity className="w-8 h-8 md:w-12 md:h-12 text-rose-500 animate-pulse" />
                    </div>
                  </div>
                  <h3 className="text-xl md:text-3xl font-black mb-2 md:mb-4 tracking-tighter uppercase italic text-white">{t.analyzingTitle}</h3>
                  <p className="text-slate-400 text-[10px] md:text-sm max-w-[280px] md:max-w-[340px] leading-relaxed font-bold uppercase">{t.analyzingDesc}</p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3 md:space-y-4">
             <div className="flex items-center justify-between px-2">
               <h3 className="text-[8px] md:text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Waveform Visualization</h3>
               {hasTorch && <span className="text-[8px] md:text-[10px] font-black text-rose-500 flex items-center gap-1.5 bg-rose-500/10 px-2 py-0.5 md:px-3 md:py-1 rounded-full"><Zap className="w-2 h-2" /> {t.flashActive}</span>}
             </div>
             <PulseChart data={ppgData} />
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-6 md:gap-6">
          {errorMessage && (
            <div className="bg-rose-950/40 border-2 border-rose-500/30 rounded-2xl md:rounded-3xl p-5 md:p-6 flex gap-3 md:gap-4 items-start animate-in fade-in slide-in-from-top-4 duration-500">
              <div className="w-10 h-10 md:w-12 md:h-12 bg-rose-500/20 rounded-xl md:rounded-2xl flex items-center justify-center shrink-0 border border-rose-500/30">
                <AlertCircle className="w-6 h-6 md:w-7 md:h-7 text-rose-500" />
              </div>
              <div>
                <p className="text-[11px] md:text-sm font-black text-white uppercase tracking-wider">{t.errorTitle}</p>
                <p className="text-[10px] md:text-xs text-rose-200/90 mt-1 md:mt-2 leading-relaxed font-bold">{errorMessage}</p>
                <button 
                  onClick={startRecording}
                  className="mt-4 text-[9px] md:text-[10px] font-black text-white bg-rose-600 px-5 py-2 rounded-lg md:rounded-xl uppercase tracking-widest shadow-lg"
                >
                  {t.retry}
                </button>
              </div>
            </div>
          )}

          <div className="bg-slate-900/40 border border-white/10 rounded-2xl md:rounded-[2rem] p-6 md:p-8 shadow-2xl backdrop-blur-md flex-1 flex flex-col">
            <h3 className="text-[10px] md:text-xs font-black text-slate-400 mb-6 md:mb-8 flex items-center gap-3 uppercase tracking-widest">
              <div className="w-2 h-2 md:w-2.5 md:h-2.5 bg-rose-600 rounded-full"></div>
              {t.healthReport}
            </h3>

            {metrics ? (
              <div className="space-y-6 md:space-y-8 animate-in fade-in zoom-in-95 duration-700">
                <div className="grid grid-cols-1 gap-4 md:gap-5">
                  <div className="bg-white/5 border border-white/5 p-5 md:p-7 rounded-xl md:rounded-[1.5rem] group transition-all hover:bg-white/10">
                    <div className="flex items-center justify-between mb-4 md:mb-5">
                      <div className="flex items-center gap-2 md:gap-3">
                        <Heart className="w-4 h-4 md:w-5 md:h-5 text-rose-500" />
                        <span className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.heartRate}</span>
                      </div>
                      <span className="text-[9px] md:text-[10px] font-black text-emerald-400 bg-emerald-500/10 px-2 md:px-3 py-1 rounded-full">NORMAL</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-5xl md:text-6xl font-black text-white tracking-tighter italic">{metrics.bpm}</span>
                      <span className="text-[10px] font-black text-slate-600 uppercase">{t.beatsPerMin}</span>
                    </div>
                  </div>

                  <div className="bg-white/5 border border-white/5 p-5 md:p-7 rounded-xl md:rounded-[1.5rem] group transition-all hover:bg-white/10">
                    <div className="flex items-center justify-between mb-4 md:mb-5">
                      <div className="flex items-center gap-2 md:gap-3">
                        <Thermometer className="w-4 h-4 md:w-5 md:h-5 text-blue-500" />
                        <span className="text-[9px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.bloodPressure}</span>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-5xl md:text-6xl font-black text-white tracking-tighter italic">{metrics.systolic}/{metrics.diastolic}</span>
                      <span className="text-[10px] font-black text-slate-600 uppercase">mmHg</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-5 md:p-7 bg-rose-600/10 border border-rose-500/20 rounded-xl md:rounded-[1.5rem] relative overflow-hidden shadow-xl">
                    <div className="absolute top-0 right-0 p-4 opacity-[0.02]">
                       <Activity className="w-20 h-20" />
                    </div>
                    <div className="flex items-center gap-2 mb-3 md:mb-4">
                      <span className="text-[9px] md:text-[10px] font-black text-rose-500 uppercase tracking-widest bg-rose-500/10 px-2 py-1 rounded-md">{t.aiAnalysis}</span>
                    </div>
                    <p className="text-xs md:text-base text-slate-100 leading-relaxed font-bold">
                      {metrics.analysis}
                    </p>
                  </div>

                  {/* Tavsiye Notları Bölümü */}
                  <div className="p-5 md:p-7 bg-emerald-600/5 border border-emerald-500/10 rounded-xl md:rounded-[1.5rem]">
                    <div className="flex items-center gap-2 mb-4">
                      <Lightbulb className="w-4 h-4 text-emerald-500" />
                      <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">{t.recommendations}</span>
                    </div>
                    <div className="space-y-3">
                      {metrics.recommendations.map((rec, index) => (
                        <div key={index} className="flex gap-3 items-start animate-in slide-in-from-left-2 duration-300" style={{ delay: `${index * 100}ms` }}>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500/60 shrink-0 mt-0.5" />
                          <p className="text-[11px] md:text-sm text-slate-300 font-medium leading-snug">
                            {rec}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 md:mt-8 flex items-center justify-between border-t border-white/10 pt-4 md:pt-6">
                    <span className="text-[9px] md:text-[10px] text-slate-500 uppercase font-black tracking-widest">{t.confidence}</span>
                    <div className="flex gap-1 md:gap-1.5">
                       {[...Array(5)].map((_, i) => (
                         <div 
                          key={i} 
                          className={`w-5 h-1.5 md:w-6 md:h-2 rounded-full transition-all duration-1000 ${i < metrics.confidence * 5 ? 'bg-rose-500 shadow-[0_0_8px_rgba(225,29,72,0.4)]' : 'bg-white/5'}`}
                         />
                       ))}
                    </div>
                  </div>
                </div>
                
                <button 
                  onClick={startRecording}
                  className="w-full py-5 md:py-6 bg-white text-black font-black rounded-xl md:rounded-[1.5rem] transition-all active:scale-95 text-[10px] md:text-xs uppercase tracking-[0.2em] shadow-xl hover:bg-slate-100 shadow-rose-900/10"
                >
                  {t.newScan}
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 md:space-y-8 py-12 md:py-20 opacity-30 grayscale">
                <div className="w-20 h-20 md:w-28 md:h-28 bg-white/5 rounded-2xl md:rounded-[2.5rem] flex items-center justify-center border border-white/10 animate-pulse">
                  <Activity className="w-8 h-8 md:w-12 md:h-12 text-slate-400" />
                </div>
                <div className="max-w-[200px] md:max-w-[240px] space-y-2 md:space-y-3">
                  <p className="text-xs md:text-sm font-black uppercase tracking-widest">{t.noDataTitle}</p>
                  <p className="text-[10px] md:text-xs text-slate-500 font-bold uppercase tracking-tight leading-relaxed">{t.noDataDesc}</p>
                </div>
              </div>
            )}
          </div>

          <div className="p-5 bg-slate-900 border-2 border-slate-800 rounded-2xl shadow-xl">
            <p className="text-[9px] md:text-xs text-slate-200 leading-relaxed font-bold uppercase tracking-tight text-center">
              <span className="text-rose-500 mr-1 italic font-black text-sm md:text-base">!</span> {t.disclaimer}
            </p>
          </div>
        </div>
      </main>

      <footer className="mt-auto mb-6 text-center opacity-30 px-4">
        <p className="text-[8px] md:text-[10px] font-black uppercase tracking-[0.3em] md:tracking-[0.5em] text-slate-500 italic leading-relaxed">
          &copy; 2024 İzmir Patnoslular Derneği<br className="md:hidden" /> • Teknoloji Birimi
        </p>
      </footer>
    </div>
  );
};

export default App;
