import { Bell, Moon, Calendar, ChevronDown, Sparkles, CheckCircle2 } from "lucide-react";

export default function Header() {
  return (
    <header className="flex flex-col gap-4 mb-6">
      <div className="flex justify-between items-center">
        <div className="flex-1 max-w-2xl bg-[#131b26] border border-emerald-500/30 rounded-xl p-3 flex items-center justify-between text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Bell size={16} />
              </div>
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full animate-ping"></span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-1.5 py-0.5 rounded">LIVE</span>
                <span className="font-medium text-white">New transaction detected!</span>
              </div>
              <p className="text-slate-400 text-[11px] mt-0.5">₹450.00 paid to Swiggy</p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-400">
            <span className="flex items-center gap-1"><Sparkles size={12} className="text-indigo-400" /> Categorized</span>
            <span>→</span>
            <span className="flex items-center gap-1 text-emerald-400"><CheckCircle2 size={12} /> Saved</span>
          </div>
        </div>

        <div className="flex items-center gap-3 ml-4">
          <button className="p-2 rounded-lg bg-[#181c27] text-slate-400 hover:text-white border border-slate-800">
            <Moon size={18} />
          </button>
          <button className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#181c27] text-slate-300 border border-slate-800 text-xs font-medium">
            <Calendar size={14} />
            <span>This Month</span>
            <ChevronDown size={14} />
          </button>
          <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center border border-indigo-400">
            AV
          </div>
        </div>
      </div>
    </header>
  );
}