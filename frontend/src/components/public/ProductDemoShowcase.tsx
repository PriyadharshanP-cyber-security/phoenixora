import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Check,
  CheckCircle2,
  CloudUpload,
  FileText,
  Heart,
  Link2,
  Lock,
  Pause,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/constants';

type DemoSceneId = 'crm' | 'gallery' | 'transfer';

interface DemoScene {
  id: DemoSceneId;
  label: string;
  badge: string;
  durationMs: number;
}

const DEMO_SCENES: DemoScene[] = [
  { id: 'crm', label: 'CRM & Invoices', badge: 'Bookings • Calendar • ₹ INR', durationMs: 4500 },
  { id: 'gallery', label: 'Client Gallery', badge: 'Proofing • Favorites • ZIP', durationMs: 4500 },
  { id: 'transfer', label: 'R2 File Transfer', badge: '10 GB Transfers • Zero Egress', durationMs: 4500 },
];

const CRM_CLIENTS = [
  { name: 'Aarav & Meera', tag: 'Wedding', amount: '₹42,000', active: true },
  { name: 'Rohan & Diya', tag: 'Pre-Wedding', amount: '₹18,500', active: false },
  { name: 'Kulkarni Studio', tag: 'Editorial', amount: '₹26,000', active: false },
  { name: 'Neha & Vikram', tag: 'Engagement', amount: '₹15,000', active: false },
];

const GALLERY_PHOTOS = [
  { id: 'IMG_0142', title: 'Haldi Ceremony', picked: true, tone: 'from-amber-500/30 via-orange-900/40 to-[#0B1120]' },
  { id: 'IMG_0189', title: 'Bridal Portrait', picked: true, tone: 'from-rose-500/25 via-slate-900/50 to-[#0B1120]' },
  { id: 'IMG_0214', title: 'Sangeet Night', picked: false, tone: 'from-blue-500/25 via-indigo-950/50 to-[#0B1120]' },
  { id: 'IMG_0268', title: 'Couple Walk', picked: true, tone: 'from-emerald-500/25 via-slate-900/50 to-[#0B1120]' },
  { id: 'IMG_0311', title: 'Ring Exchange', picked: true, tone: 'from-amber-400/25 via-stone-900/50 to-[#0B1120]' },
  { id: 'IMG_0355', title: 'Reception Toast', picked: false, tone: 'from-purple-500/25 via-slate-900/50 to-[#0B1120]' },
];

export const ProductDemoShowcase: React.FC = () => {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  const currentScene = DEMO_SCENES[sceneIdx];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % DEMO_SCENES.length);
    }, currentScene.durationMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, currentScene.durationMs]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.25 }}
      className="mt-14 relative max-w-5xl mx-auto"
    >
      {/* Ambient Amber/Blue Glow */}
      <div className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-gradient-to-r from-[#F59E0B]/20 via-[#3B82F6]/15 to-[#F59E0B]/20 blur-2xl opacity-60" />

      {/* Tablet / Device Outer Frame */}
      <div className="relative rounded-[1.75rem] border border-white/15 bg-[#0B101D]/95 p-3 sm:p-4 shadow-2xl">
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30">
              <span className={cn('w-1.5 h-1.5 rounded-full bg-[#F59E0B]', isPlaying && 'animate-pulse')} />
              LIVE DEMO
            </span>
            <span className="hidden sm:inline text-xs font-mono text-[#94A3B8]">
              {currentScene.badge}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DEMO_SCENES.map((scene, idx) => (
              <button
                key={scene.id}
                type="button"
                onClick={() => setSceneIdx(idx)}
                className={cn(
                  'relative px-3 py-1.5 rounded-lg text-xs font-semibold transition-all overflow-hidden',
                  sceneIdx === idx
                    ? 'bg-[#F59E0B] text-[#080B14]'
                    : 'bg-white/5 text-[#94A3B8] hover:text-[#F8FAFC]'
                )}
              >
                {scene.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'Pause demo' : 'Play demo'}
              className="ml-1 p-1.5 rounded-lg bg-white/5 border border-white/10 text-[#CBD5E1] hover:text-white hover:bg-white/10 transition-colors"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Auto-advance Progress Bar */}
        <div className="h-0.5 w-full bg-white/5 rounded-full overflow-hidden mb-3">
          {isPlaying && (
            <motion.div
              key={`${currentScene.id}-${sceneIdx}`}
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: currentScene.durationMs / 1000, ease: 'linear' }}
              className="h-full bg-gradient-to-r from-[#F59E0B] to-[#3B82F6]"
            />
          )}
        </div>

        {/* Animated Screen Viewport */}
        <div className="rounded-2xl bg-[#080B14] border border-white/10 p-4 sm:p-5 min-h-[340px] sm:min-h-[370px] text-left overflow-hidden">
          <AnimatePresence mode="wait">
            {currentScene.id === 'crm' && (
              <motion.div
                key="crm"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
                className="grid grid-cols-1 md:grid-cols-12 gap-4"
              >
                {/* Left Client List */}
                <div className="md:col-span-4 rounded-xl bg-[#111827]/80 border border-white/10 p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#F8FAFC]">
                    <span>Studio Clients</span>
                    <Search className="w-3.5 h-3.5 text-[#64748B]" />
                  </div>
                  <div className="space-y-2">
                    {CRM_CLIENTS.map((client, i) => (
                      <motion.div
                        key={client.name}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.08 }}
                        className={cn(
                          'rounded-lg px-2.5 py-2 border flex items-center justify-between text-xs',
                          client.active
                            ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-white'
                            : 'bg-[#080B14]/60 border-white/5 text-[#94A3B8]'
                        )}
                      >
                        <div>
                          <p className="font-semibold text-[11px]">{client.name}</p>
                          <p className="text-[10px] opacity-75">{client.tag}</p>
                        </div>
                        <span className="font-mono text-[11px] text-[#FBBF24]">{client.amount}</span>
                      </motion.div>
                    ))}
                  </div>
                </div>

                {/* Middle Shoot Calendar */}
                <div className="md:col-span-4 rounded-xl bg-[#111827]/80 border border-white/10 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#3B82F6]" />
                      Booking Calendar
                    </span>
                    <span className="text-[10px] font-mono text-[#60A5FA]">Dec 2026</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-mono">
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                      <span key={i} className="text-[#64748B] py-1">
                        {d}
                      </span>
                    ))}
                    {Array.from({ length: 21 }, (_, idx) => {
                      const day = idx + 1;
                      const isBooked = day === 12 || day === 15 || day === 19;
                      const isToday = day === 15;
                      return (
                        <div
                          key={day}
                          className={cn(
                            'py-1.5 rounded-md border',
                            isToday
                              ? 'bg-[#F59E0B] text-[#080B14] font-bold border-[#F59E0B]'
                              : isBooked
                              ? 'bg-[#3B82F6]/20 text-[#93C5FD] border-[#3B82F6]/40'
                              : 'bg-[#080B14]/50 text-[#94A3B8] border-white/5'
                          )}
                        >
                          {day}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 rounded-lg bg-[#080B14]/80 border border-white/10 px-2.5 py-2 text-[11px] flex items-center justify-between">
                    <span className="text-[#CBD5E1]">Next: Aarav & Meera Shoot</span>
                    <span className="text-emerald-400 font-semibold">Confirmed</span>
                  </div>
                </div>

                {/* Right Invoice Summary */}
                <div className="md:col-span-4 rounded-xl bg-[#111827]/80 border border-white/10 p-3.5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#F59E0B]" />
                        Invoice #INV-204
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        GST Ready
                      </span>
                    </div>
                    <p className="mt-4 text-[11px] text-[#94A3B8]">Total Package Value</p>
                    <p className="text-2xl font-extrabold text-white font-mono">₹42,000</p>
                    <div className="mt-3 space-y-1.5 text-[11px]">
                      <div className="flex justify-between text-[#CBD5E1]">
                        <span>Advance Received</span>
                        <span className="font-mono text-emerald-400">₹36,000</span>
                      </div>
                      <div className="flex justify-between text-[#CBD5E1]">
                        <span>Balance Due</span>
                        <span className="font-mono text-[#FBBF24]">₹6,000</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 rounded-lg bg-[#F59E0B] text-[#080B14] py-2 text-center text-xs font-bold">
                    Send PDF &amp; Payment Link
                  </div>
                </div>
              </motion.div>
            )}

            {currentScene.id === 'gallery' && (
              <motion.div
                key="gallery"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-[#FBBF24]">/g/aarav-meera-wedding</p>
                    <h4 className="text-base font-bold text-white">Aarav &amp; Meera — Wedding Proofing</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-xs font-semibold text-[#FBBF24] flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      86 Picks
                    </span>
                    <span className="px-3 py-1 rounded-lg bg-[#3B82F6] text-xs font-semibold text-white">
                      Download ZIP
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {GALLERY_PHOTOS.map((photo, idx) => (
                    <motion.div
                      key={photo.id}
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.06 }}
                      className={cn(
                        'relative rounded-xl border border-white/10 bg-gradient-to-br p-3 h-28 flex flex-col justify-between',
                        photo.tone
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono text-[#CBD5E1]">{photo.id}.JPG</span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold',
                            photo.picked
                              ? 'bg-[#F59E0B] text-[#080B14]'
                              : 'bg-black/40 text-[#94A3B8] border border-white/10'
                          )}
                        >
                          <Heart className={cn('w-2.5 h-2.5', photo.picked && 'fill-current')} />
                          {photo.picked ? 'Picked' : 'Select'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">{photo.title}</span>
                        {photo.picked && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {currentScene.id === 'transfer' && (
              <motion.div
                key="transfer"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
                className="grid grid-cols-1 md:grid-cols-12 gap-4"
              >
                <div className="md:col-span-7 rounded-xl bg-[#111827]/80 border border-white/10 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white flex items-center gap-2">
                      <CloudUpload className="w-4 h-4 text-[#3B82F6]" />
                      Cloudflare R2 Multipart Upload
                    </span>
                    <span className="text-[11px] font-mono text-emerald-400">Zero Egress Fees</span>
                  </div>

                  {[
                    { name: 'Aarav_Wedding_Masters_4K.zip', size: '6.8 GB', pct: 100, done: true },
                    { name: 'Candid_RAW_Selection.tar', size: '2.4 GB', pct: 84, done: false },
                  ].map((item) => (
                    <div key={item.name} className="rounded-lg bg-[#080B14]/80 border border-white/10 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[#F8FAFC] truncate">{item.name}</span>
                        <span className="text-[11px] text-[#94A3B8] shrink-0">{item.size}</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          initial={{ width: '15%' }}
                          animate={{ width: `${item.pct}%` }}
                          transition={{ duration: 1.2, ease: 'easeOut' }}
                          className={cn(
                            'h-full rounded-full',
                            item.done ? 'bg-emerald-400' : 'bg-gradient-to-r from-[#3B82F6] to-[#F59E0B]'
                          )}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#94A3B8]">
                        <span>{item.done ? 'Uploaded to R2' : 'Uploading chunks in background...'}</span>
                        <span className="font-mono text-white">{item.pct}%</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="md:col-span-5 rounded-xl bg-[#111827]/80 border border-white/10 p-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                        Shareable Transfer Link
                      </span>
                      <Lock className="w-3.5 h-3.5 text-[#FBBF24]" />
                    </div>
                    <div className="rounded-lg bg-[#080B14] border border-white/10 px-3 py-2 text-xs font-mono text-[#60A5FA] flex items-center justify-between">
                      <span>phoenixora.app/t/aarav-4k</span>
                      <Link2 className="w-3.5 h-3.5" />
                    </div>
                    <div className="space-y-1.5 text-[11px] text-[#CBD5E1]">
                      <div className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Password protection &amp; expiry enabled
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Download counter &amp; max-limit tracking
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 rounded-lg bg-[#3B82F6]/20 border border-[#3B82F6]/40 text-[#93C5FD] py-2 text-center text-xs font-semibold">
                    Ready for Client Download
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
};
