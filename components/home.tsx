"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AxiosError } from "axios";
import httpRequest from "@/lib/http";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Layers,
  CheckCircle2,
  MessageSquare,
  Bug,
  Share2,
  LayoutDashboard,
  ArrowRight,
  Zap,
  Rocket,
  Shield,
  Terminal,
  GitBranch,
  Sparkles,
  Users,
  Code2,
  Loader2,
  Clock,
  FolderGit2
} from "lucide-react";

export interface Session {
  id: string;
  email: string;
  fullname: string;
  role: "USER" | "ADMIN";
  iat: number;
  exp: number;
}

const Home = () => {
  const router = useRouter();
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleLoginRedirect = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setIsAuthenticating(true);
    try {
      const { data } = await httpRequest.get("/user/session");
      redirectUser(data.session);
    } catch (error) {
      const err = error as AxiosError;

      if (err.response?.status === 401) {
        try {
          await httpRequest.get("/user/refresh-token");
          const { data } = await httpRequest.get("/user/session");
          redirectUser(data.session);
        } catch (refreshError) {
          console.log(refreshError)
          router.push("/login");
        }
      } else {
        router.push("/login");
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  const redirectUser = (session: Session) => {
    if (!session) {
      router.push("/login");
      return;
    }
    if (session.role === "ADMIN") {
      router.push("/admin");
    } else {
      router.push("/user");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground selection:bg-primary/20 selection:text-primary overflow-x-hidden">
      
      {/* --- Ambient Background Glow --- */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-[20%] left-1/2 h-[320px] w-[320px] -translate-x-1/2 rounded-full bg-primary/10 blur-[100px] opacity-60 sm:h-[500px] sm:w-[800px] sm:blur-[120px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />
      </div>

      {/* --- Floating Glass Navbar --- */}
      <header className="sticky top-2 z-50 px-3 sm:top-4 sm:px-6">
        <div className="mx-auto max-w-6xl rounded-2xl border border-border/60 bg-background/80 px-3 py-2.5 shadow-sm backdrop-blur-xl sm:px-4">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="group flex items-center gap-2.5">
              <div className="rounded-xl bg-primary p-2 text-primary-foreground shadow-md shadow-primary/20 transition-transform group-hover:scale-105">
                <Layers className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold tracking-tight">DevSync</span>
            </Link>

            <nav className="hidden items-center gap-8 md:flex">
              <Link href="#features" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                Features
              </Link>
              <Link href="#workflow" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                Workflow
              </Link>
              <Link href="#preview" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                Workspace
              </Link>
            </nav>

            <div className="flex items-center gap-2 sm:gap-2.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLoginRedirect}
                disabled={isAuthenticating}
                className="px-2 text-sm font-medium hover:bg-muted/80 sm:px-3"
              >
                {isAuthenticating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Log in"}
              </Button>
              <Link href="/signup">
                <Button size="sm" className="rounded-xl px-3 font-medium shadow-sm shadow-primary/20 sm:px-4">
                  <span className="sm:hidden">Start</span>
                  <span className="hidden sm:inline">Get Started</span>
                </Button>
              </Link>
            </div>
          </div>
          <nav className="mt-3 flex items-center gap-4 overflow-x-auto border-t border-border/50 pt-3 text-sm md:hidden">
            <Link href="#features" className="whitespace-nowrap font-medium text-muted-foreground transition-colors hover:text-foreground">
              Features
            </Link>
            <Link href="#workflow" className="whitespace-nowrap font-medium text-muted-foreground transition-colors hover:text-foreground">
              Workflow
            </Link>
            <Link href="#preview" className="whitespace-nowrap font-medium text-muted-foreground transition-colors hover:text-foreground">
              Workspace
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        
        {/* --- Hero Section --- */}
        <section className="relative px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 md:pb-32 md:pt-24">
          <div className="mx-auto max-w-5xl space-y-6 text-center sm:space-y-8">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-semibold tracking-wide uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Built for Student Builders & Hackathon Teams</span>
            </div>

            <h1 className="text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl md:text-7xl">
              Sync your codebase.{" "}
              <span className="bg-gradient-to-r from-primary via-primary/80 to-blue-500 bg-clip-text text-transparent">
                Ship before the deadline.
              </span>
            </h1>

            <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-xl">
              Ditch scattered WhatsApp groups, messy Notion docs, and bloated enterprise tools. 
              DevSync brings sprints, bug tracking, and team chat into one fast workspace.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Button
                size="lg"
                onClick={handleLoginRedirect}
                disabled={isAuthenticating}
                className="h-12 px-8 rounded-xl text-base font-semibold shadow-lg shadow-primary/25 group w-full sm:w-auto"
              >
                {isAuthenticating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Checking Session...
                  </>
                ) : (
                  <>
                    Start Building Free
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </Button>

              <Link href="#preview" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="h-12 px-8 rounded-xl text-base font-medium w-full sm:w-auto bg-background/50 backdrop-blur-sm">
                  <Terminal className="mr-2 h-4 w-4 text-muted-foreground" />
                  Explore Workspace
                </Button>
              </Link>
            </div>

            {/* Social Proof Pill */}
            <div className="flex flex-col items-center justify-center gap-3 pt-4 text-sm text-muted-foreground sm:flex-row">
              <div className="flex -space-x-2.5">
                {[
                  { initials: "AK", bg: "bg-blue-500/15 text-blue-600 border-blue-500/30" },
                  { initials: "SR", bg: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" },
                  { initials: "MJ", bg: "bg-purple-500/15 text-purple-600 border-purple-500/30" },
                  { initials: "PD", bg: "bg-amber-500/15 text-amber-600 border-amber-500/30" },
                ].map((user, idx) => (
                  <div
                    key={idx}
                    className={`h-8 w-8 rounded-full border-2 border-background flex items-center justify-center text-xs font-bold ${user.bg}`}
                  >
                    {user.initials}
                  </div>
                ))}
              </div>
              <span>Trusted by <strong className="text-foreground font-semibold">500+</strong> campus dev teams & hackathon winners</span>
            </div>
          </div>

          {/* --- Realistic Interactive-Style Dashboard Mockup --- */}
          <div id="preview" className="relative mx-auto mt-12 max-w-6xl md:mt-20">
            <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-primary/30 via-blue-500/20 to-purple-500/30 blur-2xl opacity-50" />
            
            <div className="relative rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xl shadow-2xl overflow-hidden">
              {/* Browser Window Top Bar */}
              <div className="flex flex-col gap-3 border-b bg-muted/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-rose-500/80" />
                  <span className="h-3 w-3 rounded-full bg-amber-500/80" />
                  <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
                </div>
                <div className="flex min-w-0 items-center gap-2 rounded-md border bg-background/80 px-3 py-1 font-mono text-xs text-muted-foreground">
                  <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate">app.devsync.io/hackathon-mvp</span>
                </div>
                <Badge variant="secondary" className="w-fit text-[10px] font-mono">
                  Sprint #04 Active
                </Badge>
              </div>

              {/* Dashboard Body */}
              <div className="grid md:grid-cols-12 divide-y md:divide-y-0 md:divide-x">
                {/* Left Mini Sidebar */}
                <div className="hidden md:flex md:col-span-3 flex-col justify-between p-4 bg-muted/20">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Workspace</span>
                      <Badge variant="outline" className="text-[10px]">Team of 4</Badge>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-primary/10 text-primary text-sm font-medium">
                        <LayoutDashboard className="h-4 w-4" />
                        <span>Sprint Board</span>
                      </div>
                      <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-muted-foreground text-sm">
                        <Bug className="h-4 w-4" />
                        <span>Bug Tracker</span>
                        <span className="ml-auto text-xs bg-rose-500/15 text-rose-500 px-1.5 py-0.5 rounded font-semibold">3</span>
                      </div>
                      <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-muted-foreground text-sm">
                        <MessageSquare className="h-4 w-4" />
                        <span>#backend-api</span>
                      </div>
                      <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-muted-foreground text-sm">
                        <Share2 className="h-4 w-4" />
                        <span>Docs & Env</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border bg-background/60 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Sprint Progress</span>
                      <span className="font-bold text-primary">78%</span>
                    </div>
                    <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full w-[78%] bg-primary rounded-full" />
                    </div>
                  </div>
                </div>

                {/* Main Kanban Columns */}
                <div className="md:col-span-9 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 bg-background/40">
                  {/* Column 1: To Do */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground px-1">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-slate-400" />
                        BACKLOG
                      </span>
                      <span>2</span>
                    </div>
                    <MockTaskCard
                      id="DS-24"
                      tag="UI/UX"
                      tagColor="bg-purple-500/10 text-purple-500"
                      title="Responsive mobile drawer navigation"
                      assignee="AK"
                    />
                    <MockTaskCard
                      id="DS-25"
                      tag="Docs"
                      tagColor="bg-blue-500/10 text-blue-500"
                      title="Write API endpoints README for judges"
                      assignee="PD"
                    />
                  </div>

                  {/* Column 2: In Progress */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground px-1">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                        IN PROGRESS
                      </span>
                      <span>2</span>
                    </div>
                    <MockTaskCard
                      id="DS-31"
                      tag="Bug"
                      tagColor="bg-rose-500/10 text-rose-500"
                      title="Fix JWT refresh token race condition"
                      assignee="SR"
                      highlight
                    />
                    <MockTaskCard
                      id="DS-32"
                      tag="Feature"
                      tagColor="bg-amber-500/10 text-amber-600"
                      title="Socket.io real-time task status sync"
                      assignee="MJ"
                    />
                  </div>

                  {/* Column 3: Shipped */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground px-1">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        SHIPPED
                      </span>
                      <span>2</span>
                    </div>
                    <MockTaskCard
                      id="DS-18"
                      tag="Auth"
                      tagColor="bg-emerald-500/10 text-emerald-600"
                      title="Role-based Admin & Student routes"
                      assignee="SR"
                      done
                    />
                    <MockTaskCard
                      id="DS-19"
                      tag="Setup"
                      tagColor="bg-emerald-500/10 text-emerald-600"
                      title="Dockerize PostgreSQL + Prisma schema"
                      assignee="AK"
                      done
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --- Bento Grid Features Section --- */}
        <section id="features" className="border-t bg-muted/20 px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl mb-14 space-y-3">
              <Badge variant="outline" className="text-primary border-primary/30">Everything You Need</Badge>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
                Zero enterprise bloat. Pure shipping speed.
              </h2>
              <p className="text-muted-foreground text-lg">
                Designed specifically for semester capstone projects, coding clubs, and 36-hour hackathons.
              </p>
            </div>

            <div className="grid md:grid-cols-6 gap-5">
              {/* Large Bento Card 1 */}
              <div className="md:col-span-4 rounded-2xl border bg-card p-5 sm:p-8 flex flex-col justify-between hover:border-primary/40 transition-colors">
                <div className="space-y-3 max-w-md">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <LayoutDashboard className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold">Visual Sprint & Task Boards</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    Break down complex project specs into bite-sized issues. Assign owners, set priority tags, and track who’s blocking whom in real time.
                  </p>
                </div>
                <div className="mt-8 pt-6 border-t flex flex-wrap gap-2">
                  <Badge variant="secondary">Kanban View</Badge>
                  <Badge variant="secondary">Priority Labels</Badge>
                  <Badge variant="secondary">Deadline Alerts</Badge>
                  <Badge variant="secondary">Role Permissions</Badge>
                </div>
              </div>

              {/* Bento Card 2 */}
              <div className="md:col-span-2 rounded-2xl border bg-card p-5 sm:p-8 flex flex-col justify-between hover:border-primary/40 transition-colors">
                <div className="space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                    <Bug className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold">Instant Bug Triage</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    Log reproducible bugs with severity levels so critical crashes get squashed before demo day.
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-2 text-xs font-mono text-rose-500 bg-rose-500/5 px-3 py-2 rounded-lg border border-rose-500/20">
                  <Zap className="h-3.5 w-3.5" />
                  <span>CRITICAL: API 500 on /checkout</span>
                </div>
              </div>

              {/* Bento Card 3 */}
              <div className="md:col-span-2 rounded-2xl border bg-card p-5 sm:p-8 flex flex-col justify-between hover:border-primary/40 transition-colors">
                <div className="space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold">Context-First Chat</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    Keep technical discussions tied directly to your workspace instead of losing links in group texts.
                  </p>
                </div>
                <div className="mt-6 text-xs text-muted-foreground flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <span>Real-time team presence</span>
                </div>
              </div>

              {/* Large Bento Card 4 */}
              <div className="md:col-span-4 rounded-2xl border bg-card p-5 sm:p-8 flex flex-col justify-between hover:border-primary/40 transition-colors">
                <div className="space-y-3 max-w-md">
                  <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                    <Share2 className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold">Centralized Assets & Docs</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    Store architecture diagrams, Figma links, pitch decks, and setup guides in one structured vault accessible to every teammate.
                  </p>
                </div>
                <div className="mt-8 grid grid-cols-3 gap-3 text-xs font-mono text-muted-foreground">
                  <div className="p-2.5 rounded-lg border bg-muted/40 truncate">architecture.pdf</div>
                  <div className="p-2.5 rounded-lg border bg-muted/40 truncate">schema.prisma</div>
                  <div className="p-2.5 rounded-lg border bg-muted/40 truncate">demo-pitch.fig</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --- Streamlined Workflow Section --- */}
        <section id="workflow" className="border-t px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-5xl mx-auto">
            <div className="text-center max-w-xl mx-auto mb-16 space-y-3">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">From idea to deployed in 3 steps</h2>
              <p className="text-muted-foreground">Set up your entire engineering workflow in under two minutes.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              <WorkflowStep
                step="01"
                icon={<Code2 className="h-5 w-5" />}
                title="Create Your Workspace"
                description="Sign up and spin up a dedicated hub for your project, club, or hackathon squad."
              />
              <WorkflowStep
                step="02"
                icon={<GitBranch className="h-5 w-5" />}
                title="Onboard Your Squad"
                description="Invite teammates with a single link and assign Admin or Member roles effortlessly."
              />
              <WorkflowStep
                step="03"
                icon={<Rocket className="h-5 w-5" />}
                title="Track & Ship Fast"
                description="Create sprints, squash bugs, share files, and ship your MVP ahead of schedule."
              />
            </div>
          </div>
        </section>

        {/* --- Bottom CTA Banner --- */}
        <section className="px-4 py-14 sm:px-6 sm:py-20">
          <div className="relative mx-auto max-w-5xl space-y-6 overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/10 via-primary/5 to-background p-6 text-center sm:p-10 md:p-16">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
              Ready to sync your next big build?
            </h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              Free forever for student developers. No credit card required—just create an account and start shipping.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/signup">
                <Button size="lg" className="h-12 px-8 rounded-xl font-semibold shadow-lg shadow-primary/20">
                  Create Free Account
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="lg"
                onClick={handleLoginRedirect}
                className="h-12 px-6 rounded-xl"
              >
                Already have an account? Log in
              </Button>
            </div>
          </div>
        </section>

      </main>

      {/* --- Clean Footer --- */}
      <footer className="border-t bg-muted/10 px-4 py-12 sm:px-6 sm:py-14">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 sm:gap-10 md:grid-cols-5">
          <div className="col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="bg-primary text-primary-foreground rounded-lg p-1.5">
                <Layers className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold tracking-tight">DevSync</span>
            </div>
            <p className="text-muted-foreground text-sm max-w-xs leading-relaxed">
              The modern collaboration workspace crafted for student developers, builders, and campus teams.
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Product</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="#features" className="hover:text-foreground transition-colors">Features</Link></li>
              <li><Link href="#preview" className="hover:text-foreground transition-colors">Workspace</Link></li>
              <li><Link href="#workflow" className="hover:text-foreground transition-colors">How it Works</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Resources</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="#" className="hover:text-foreground transition-colors">Documentation</Link></li>
              <li><Link href="#" className="hover:text-foreground transition-colors">Changelog</Link></li>
              <li><Link href="#" className="hover:text-foreground transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">Community</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="#" className="hover:text-foreground transition-colors">GitHub</Link></li>
              <li><Link href="#" className="hover:text-foreground transition-colors">Discord</Link></li>
              <li><Link href="#" className="hover:text-foreground transition-colors">X (Twitter)</Link></li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-6xl flex-col items-center justify-between gap-4 border-t pt-8 text-center text-xs text-muted-foreground sm:mt-12 sm:flex-row sm:text-left">
          <p>© {new Date().getFullYear()} DevSync. Built for builders.</p>
          <div className="flex items-center gap-2">
            <Shield className="h-3.5 w-3.5 text-emerald-500" />
            <span>End-to-End Encrypted Sessions</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

// --- Helper Sub-components ---

const MockTaskCard = ({
  id,
  tag,
  tagColor,
  title,
  assignee,
  highlight = false,
  done = false,
}: {
  id: string;
  tag: string;
  tagColor: string;
  title: string;
  assignee: string;
  highlight?: boolean;
  done?: boolean;
}) => (
  <div
    className={`p-3.5 rounded-xl border bg-card space-y-3 transition-all ${
      highlight ? "border-primary/40 shadow-sm ring-1 ring-primary/10" : "border-border/70"
    }`}
  >
    <div className="flex items-center justify-between">
      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${tagColor}`}>
        {tag}
      </span>
      {done ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
      ) : (
        <Clock className="h-3.5 w-3.5 text-muted-foreground/60" />
      )}
    </div>
    <p className={`text-xs font-medium leading-snug ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>
      {title}
    </p>
    <div className="flex items-center justify-between pt-1">
      <div className="h-5 w-5 rounded-full bg-muted flex items-center justify-center text-[9px] font-bold text-muted-foreground">
        {assignee}
      </div>
      <span className="text-[10px] text-muted-foreground font-mono">{id}</span>
    </div>
  </div>
);

const WorkflowStep = ({
  step,
  icon,
  title,
  description,
}: {
  step: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) => (
  <div className="relative p-6 rounded-2xl border bg-card/50 space-y-4">
    <div className="flex items-center justify-between">
      <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
        {icon}
      </div>
      <span className="text-3xl font-black text-muted-foreground/20 font-mono">{step}</span>
    </div>
    <h3 className="text-lg font-bold">{title}</h3>
    <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
  </div>
);

export default Home;