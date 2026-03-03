import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowRight, Zap, ClipboardList, Target, CheckCircle2, Sparkles } from "lucide-react";
import ComplianceChecker from "@/components/ComplianceChecker";
import SFSymbol from "@/components/SFSymbol";

const features = [
  {
    sfSymbol: "bolt.fill" as const,
    title: "Instant Analysis",
    description: "Upload your design, get a compliance report in seconds",
    detail: "Powered by Claude Opus AI",
  },
  {
    sfSymbol: "square.stack.fill" as const,
    title: "Complete Coverage",
    description: "Checks logo, colors, typography, spacing, and more",
    detail: "100+ brand elements checked",
  },
  {
    sfSymbol: "target" as const,
    title: "Actionable Insights",
    description: "Get specific fixes with guideline references",
    detail: "Line-by-line recommendations",
  },
];

const checks = [
  "Logo usage & clear space",
  "Color palette compliance",
  "Typography & font weights",
  "Spacing & layout rules",
  "Tone & voice guidelines",
  "Image style consistency",
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/10 bg-white/5 backdrop-blur-md">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-white text-lg">BrandGuard</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm text-white/70 hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="text-sm text-white/70 hover:text-white transition-colors">How it works</a>
          </div>
          <Button variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white text-sm">
            Sign in
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#1338E8]">
        {/* Background orbs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full bg-white/10 blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-white/5 blur-3xl" />
        </div>

        {/* Grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />

        <div className="relative container mx-auto px-6 text-center">
          <Badge className="mb-6 inline-flex items-center gap-1.5 bg-white/10 text-white border-white/20 hover:bg-white/10 px-4 py-1.5 text-sm font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Now in beta — try it free
          </Badge>

          <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white mb-6 leading-[1.1]">
            Catch Brand Violations
            <br />
            <span>
              in 30 Seconds
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-white/60 max-w-xl mx-auto mb-10 leading-relaxed">
            AI-powered compliance checking for your brand guidelines.
            <br className="hidden sm:block" />
            No more manual reviews.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              size="lg"
              className="w-full sm:w-auto h-14 px-8 text-base font-semibold bg-white text-gray-900 hover:bg-white/90 shadow-xl shadow-gray-900/30 rounded-xl gap-2 group"
            >
              Try It Free
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Button>
            <Button
              size="lg"
              variant="ghost"
              className="w-full sm:w-auto h-14 px-8 text-base text-white/80 hover:text-white hover:bg-white/10 rounded-xl"
            >
              See how it works
            </Button>
          </div>

          <p className="mt-6 text-sm text-white/40">
            No credit card required &nbsp;·&nbsp; Free for up to 10 checks/month
          </p>

          {/* Mock UI preview */}
          <div className="mt-20 mx-auto max-w-2xl">
            <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-1 shadow-2xl shadow-gray-900/40">
              <div className="rounded-xl bg-slate-900/80 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-500/70" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
                  <div className="w-3 h-3 rounded-full bg-green-500/70" />
                  <div className="ml-3 text-xs text-white/30 font-mono">brand-compliance-report.md</div>
                </div>
                <div className="space-y-2 text-left font-mono text-sm">
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-400">✓</span>
                    <span className="text-white/60">Logo clear space &nbsp;</span>
                    <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">Pass</Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-red-400">✗</span>
                    <span className="text-white/60">Primary color #3B2FFF used incorrectly</span>
                    <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">Fail</Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-yellow-400">⚠</span>
                    <span className="text-white/60">Font weight should be 600, found 400</span>
                    <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-xs">Warning</Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-400">✓</span>
                    <span className="text-white/60">Spacing grid &nbsp;</span>
                    <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">Pass</Badge>
                  </div>
                  <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between">
                    <span className="text-white/40 text-xs">Compliance score</span>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-32 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full w-[76%] rounded-full bg-gradient-to-r from-[#1338E8] to-[#4B6EFF]" />
                      </div>
                      <span className="text-white font-semibold text-sm">76%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-28 bg-slate-50">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-[#EEF2FF] text-[#1338E8] border-[#C7D2FE] hover:bg-[#E0E7FF]">
              Features
            </Badge>
            <h2 className="text-4xl font-bold text-slate-900 mb-4 tracking-tight">
              Everything you need for brand compliance
            </h2>
            <p className="text-lg text-slate-500 max-w-lg mx-auto">
              Stop spending hours on manual reviews. Let AI catch violations instantly.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {features.map((feature) => (
              <Card
                key={feature.title}
                className="border-slate-200 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group bg-white"
              >
                <CardContent className="p-8">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#EEF2FF] to-[#C7D2FE] flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                    <SFSymbol name={feature.sfSymbol} size={26} color="#1338E8" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-slate-500 leading-relaxed mb-4">
                    {feature.description}
                  </p>
                  <span className="inline-flex items-center text-xs font-medium text-[#1338E8] bg-[#EEF2FF] rounded-full px-3 py-1">
                    {feature.detail}
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Compliance checker — 3-step workflow */}
      <ComplianceChecker />

      {/* How it works */}
      <section id="how-it-works" className="py-28 bg-white">
        <div className="container mx-auto px-6">
          <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-16 items-center">
            <div>
              <Badge className="mb-4 bg-[#EEF2FF] text-[#1338E8] border-[#C7D2FE] hover:bg-[#E0E7FF]">
                How it works
              </Badge>
              <h2 className="text-4xl font-bold text-slate-900 mb-6 tracking-tight leading-tight">
                Brand compliance in
                <br />
                three simple steps
              </h2>
              <div className="space-y-6">
                {[
                  { step: "01", title: "Upload your guidelines", desc: "Paste your brand guidelines as text or upload a PDF." },
                  { step: "02", title: "Submit your content", desc: "Add the design copy, campaign text, or asset description to check." },
                  { step: "03", title: "Get your report", desc: "Receive a detailed compliance report with a score and specific fixes in seconds." },
                ].map((item) => (
                  <div key={item.step} className="flex gap-5">
                    <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#1338E8] text-white text-xs font-bold flex items-center justify-center">
                      {item.step}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 mb-0.5">{item.title}</p>
                      <p className="text-slate-500 text-sm leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Checklist panel */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 shadow-sm">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-5">
                What gets checked
              </p>
              <ul className="space-y-3">
                {checks.map((check) => (
                  <li key={check} className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#1338E8] flex-shrink-0" />
                    <span className="text-slate-700 text-sm">{check}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between">
                <span className="text-sm text-slate-500">Avg. compliance score</span>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-24 rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-[#1338E8] to-[#4B6EFF]" />
                  </div>
                  <span className="text-sm font-bold text-slate-900">82%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-28 bg-[#1338E8] relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-[500px] h-[500px] rounded-full bg-white/10 blur-3xl" />
        </div>
        <div className="relative container mx-auto px-6 text-center">
          <h2 className="text-4xl sm:text-5xl font-extrabold text-white mb-4 tracking-tight">
            Start checking your brand today
          </h2>
          <p className="text-lg text-white/60 mb-10 max-w-md mx-auto">
            Join teams who ship on-brand every time with BrandGuard.
          </p>
          <Button
            size="lg"
            className="h-14 px-10 text-base font-semibold bg-white text-gray-900 hover:bg-white/90 shadow-2xl shadow-gray-900/40 rounded-xl gap-2 group"
          >
            Try It Free
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Button>
          <p className="mt-4 text-sm text-white/40">
            No credit card required
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 bg-white py-10">
        <div className="container mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-slate-900">BrandGuard</span>
          </div>
          <p className="text-sm text-slate-400">
            © {new Date().getFullYear()} BrandGuard. Built with Claude Opus AI.
          </p>
        </div>
      </footer>
    </div>
  );
}
