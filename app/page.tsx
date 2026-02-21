'use client'

import React, { useState, useCallback, useRef, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Loader2, ChevronDown, ChevronUp, Copy, Download, RotateCcw, CheckCircle, AlertCircle, FileText, ArrowRight, Clock } from 'lucide-react'
import { FiGithub, FiFileText, FiHash, FiMessageSquare } from 'react-icons/fi'
import { SiSlack } from 'react-icons/si'
import { VscBook, VscFileCode } from 'react-icons/vsc'

// ---- Constants ----
const COORDINATOR_ID = '699a1e7f4274f089c16d42fc'
const FINALIZER_ID = '699a1e7f22d14f71e72922b3'
const GITHUB_CONTEXT_ID = '699a1e617a83a1f004cc0ca2'
const SLACK_FEEDBACK_ID = '699a1e61520a48afa0342cba'

const STORAGE_KEY = 'docflow_draft_autosave'

type AppState = 'input' | 'generating' | 'reviewing' | 'finalizing' | 'complete'

// ---- Types ----
interface DraftData {
  overview: string
  key_changes: string
  api_reference: string
  discussion_summary: string
  action_items: string
  full_draft: string
}

interface FinalData {
  executive_summary: string
  table_of_contents: string
  final_document: string
  metadata: string
  changelog: string
}

interface ArtifactFile {
  file_url: string
  name: string
  format_type: string
}

interface FormData {
  repoName: string
  docTopic: string
  docType: string
  slackChannel: string
  additionalContext: string
}

// ---- Sample Data ----
const SAMPLE_FORM: FormData = {
  repoName: 'acme-corp/payment-gateway',
  docTopic: 'Authentication API module refactoring',
  docType: 'API Reference',
  slackChannel: '#backend-engineering',
  additionalContext: 'Focus on the OAuth2 flow changes introduced in PR #247 and the new rate-limiting middleware.',
}

const SAMPLE_DRAFT: DraftData = {
  overview: '## Overview\n\nThis document covers the recent refactoring of the Authentication API module in the `payment-gateway` repository. The changes include a migration from session-based authentication to **OAuth2 bearer tokens**, introduction of a new rate-limiting middleware, and updates to all downstream service integrations.\n\nThe refactoring improves security posture, reduces session-related memory overhead by ~40%, and aligns with industry-standard authentication practices.',
  key_changes: '## Key Changes\n\n- **OAuth2 Bearer Token Support**: Replaced session cookies with JWT-based bearer tokens\n- **Rate Limiting Middleware**: New `RateLimiter` class with configurable sliding window algorithm\n- **Token Refresh Flow**: Automatic refresh token rotation with configurable expiry\n- **Backward Compatibility**: Legacy session endpoints deprecated but functional for 90-day migration period\n- **Error Response Standardization**: All auth errors now follow RFC 7807 Problem Details format',
  api_reference: '## API Reference\n\n### POST /auth/token\nRequest a new access token using credentials or refresh token.\n\n**Request Body:**\n```json\n{\n  "grant_type": "password | refresh_token",\n  "username": "string (optional)",\n  "password": "string (optional)",\n  "refresh_token": "string (optional)"\n}\n```\n\n**Response (200):**\n```json\n{\n  "access_token": "eyJhbGciOi...",\n  "token_type": "Bearer",\n  "expires_in": 3600,\n  "refresh_token": "dGhpcyBpcyB..."\n}\n```\n\n### DELETE /auth/token\nRevoke the current access token.\n\n### GET /auth/userinfo\nRetrieve authenticated user profile. Requires `Authorization: Bearer <token>` header.',
  discussion_summary: '## Discussion Summary\n\nFrom **#backend-engineering** Slack channel:\n\n- Team discussed concerns about token storage on mobile clients (resolved: using secure keychain)\n- **@sarah_m** raised question about rate limit headers -- agreed to include `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers\n- Decision to keep legacy session support for 90 days was approved by **@tech_lead**\n- Performance benchmarks shared by **@devops_dan**: token validation is 3x faster than session lookup',
  action_items: '## Action Items\n\n- [ ] Update SDK documentation for all client libraries (Python, JS, Go)\n- [ ] Add rate-limit headers to response schema documentation\n- [ ] Create migration guide for teams still using session-based auth\n- [ ] Schedule load testing for the new token validation endpoint\n- [ ] Update Postman collection with new auth endpoints\n- [x] Merge PR #247 into main branch\n- [x] Deploy to staging environment',
  full_draft: '# Authentication API Module - Technical Documentation\n\n## Overview\n\nThis document covers the recent refactoring of the Authentication API module in the `payment-gateway` repository. The changes include a migration from session-based authentication to **OAuth2 bearer tokens**, introduction of a new rate-limiting middleware, and updates to all downstream service integrations.\n\n## Key Changes\n\n- **OAuth2 Bearer Token Support**: Replaced session cookies with JWT-based bearer tokens\n- **Rate Limiting Middleware**: New `RateLimiter` class with configurable sliding window algorithm\n- **Token Refresh Flow**: Automatic refresh token rotation with configurable expiry\n- **Backward Compatibility**: Legacy session endpoints deprecated but functional for 90-day migration period\n\n## API Reference\n\n### POST /auth/token\nRequest a new access token using credentials or refresh token.\n\n### DELETE /auth/token\nRevoke the current access token.\n\n### GET /auth/userinfo\nRetrieve authenticated user profile.\n\n## Discussion Summary\n\nKey decisions from #backend-engineering Slack discussions are incorporated above.\n\n## Action Items\n\n- Update SDK documentation\n- Create migration guide\n- Schedule load testing\n- Update Postman collection',
}

const SAMPLE_FINAL: FinalData = {
  executive_summary: 'The Authentication API module has been refactored from session-based to OAuth2 bearer token authentication. This improves security, reduces memory overhead by approximately 40%, and standardizes the authentication flow across all services. A new rate-limiting middleware has been introduced. Legacy session support remains available for a 90-day migration period.',
  table_of_contents: '1. Executive Summary\n2. Overview\n3. Key Changes\n   3.1 OAuth2 Bearer Tokens\n   3.2 Rate Limiting\n   3.3 Token Refresh\n   3.4 Backward Compatibility\n4. API Reference\n   4.1 POST /auth/token\n   4.2 DELETE /auth/token\n   4.3 GET /auth/userinfo\n5. Discussion Summary\n6. Action Items\n7. Changelog\n8. Metadata',
  final_document: '# Authentication API Module - Final Documentation\n\n## 1. Executive Summary\n\nThe Authentication API module has been refactored from session-based to OAuth2 bearer token authentication, improving security and reducing memory overhead by ~40%.\n\n## 2. Overview\n\nThis document covers the recent refactoring of the Authentication API module in the `payment-gateway` repository.\n\n## 3. Key Changes\n\n### 3.1 OAuth2 Bearer Token Support\nReplaced session cookies with JWT-based bearer tokens for all API endpoints.\n\n### 3.2 Rate Limiting Middleware\nNew `RateLimiter` class implements a configurable sliding window algorithm.\n\n### 3.3 Token Refresh Flow\nAutomatic refresh token rotation with configurable expiry windows.\n\n### 3.4 Backward Compatibility\nLegacy session endpoints are deprecated but remain functional for a 90-day migration period.\n\n## 4. API Reference\n\n### 4.1 POST /auth/token\nRequest a new access token.\n\n### 4.2 DELETE /auth/token\nRevoke the current access token.\n\n### 4.3 GET /auth/userinfo\nRetrieve authenticated user profile. Requires `Authorization: Bearer <token>` header.\n\n## 5. Discussion Summary\n\nKey decisions from team discussions have been incorporated into this document.\n\n## 6. Action Items\n\nSee project board for current status of all items.\n\n## 7. Changelog\n\nSee changelog section below.',
  metadata: 'Version: 2.1.0 | Authors: Documentation Coordinator, GitHub Context Agent, Slack Feedback Agent | Generated: 2025-01-15 | Repository: acme-corp/payment-gateway | Branch: main',
  changelog: '## Changelog\n\n- **v2.1.0** (2025-01-15): Refactored auth module to OAuth2 bearer tokens\n- **v2.0.3** (2025-01-10): Fixed session timeout handling edge case\n- **v2.0.2** (2024-12-28): Added rate limiting configuration options\n- **v2.0.1** (2024-12-15): Initial rate limiting middleware\n- **v2.0.0** (2024-12-01): Major version bump for new auth architecture',
}

// ---- Helpers ----

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-emerald-300">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-white">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-white">{line.slice(2)}</h2>
        if (line.startsWith('- [x] '))
          return <li key={i} className="ml-4 text-sm flex items-center gap-2 text-slate-300"><CheckCircle className="h-3.5 w-3.5 text-emerald-400 shrink-0" /><span className="line-through opacity-70">{formatInline(line.slice(6))}</span></li>
        if (line.startsWith('- [ ] '))
          return <li key={i} className="ml-4 text-sm flex items-center gap-2 text-slate-300"><span className="h-3.5 w-3.5 border border-slate-500 rounded-sm shrink-0 inline-block" />{formatInline(line.slice(6))}</li>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm text-slate-300">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm text-slate-300">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (line.startsWith('```'))
          return <div key={i} className="font-mono text-xs bg-slate-900 rounded px-2 py-0.5 text-emerald-300">{line.replace(/```\w*/, '')}</div>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm text-slate-300">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) {
    // Handle inline code
    const codeParts = text.split(/`([^`]+)`/g)
    if (codeParts.length === 1) return text
    return codeParts.map((part, i) =>
      i % 2 === 1
        ? <code key={i} className="bg-slate-800 px-1 py-0.5 rounded text-xs text-emerald-300 font-mono">{part}</code>
        : part
    )
  }
  return parts.map((part, i) =>
    i % 2 === 1
      ? <strong key={i} className="font-semibold text-white">{part}</strong>
      : <React.Fragment key={i}>{formatInlineCode(part)}</React.Fragment>
  )
}

function formatInlineCode(text: string) {
  const codeParts = text.split(/`([^`]+)`/g)
  if (codeParts.length === 1) return text
  return codeParts.map((part, i) =>
    i % 2 === 1
      ? <code key={i} className="bg-slate-800 px-1 py-0.5 rounded text-xs text-emerald-300 font-mono">{part}</code>
      : part
  )
}

function handleDraftResponse(result: any): DraftData {
  try {
    const response = result?.response?.result
    if (!response) throw new Error('No response data')
    return {
      overview: response.overview ?? '',
      key_changes: response.key_changes ?? '',
      api_reference: response.api_reference ?? '',
      discussion_summary: response.discussion_summary ?? '',
      action_items: response.action_items ?? '',
      full_draft: response.full_draft ?? '',
    }
  } catch {
    const raw = result?.response?.message ?? result?.raw_response ?? ''
    return {
      overview: '',
      key_changes: '',
      api_reference: '',
      discussion_summary: '',
      action_items: '',
      full_draft: typeof raw === 'string' ? raw : JSON.stringify(raw),
    }
  }
}

function handleFinalResponse(result: any): FinalData {
  try {
    const response = result?.response?.result
    if (!response) throw new Error('No response data')
    return {
      executive_summary: response.executive_summary ?? '',
      table_of_contents: response.table_of_contents ?? '',
      final_document: response.final_document ?? '',
      metadata: response.metadata ?? '',
      changelog: response.changelog ?? '',
    }
  } catch {
    const raw = result?.response?.message ?? result?.raw_response ?? ''
    return {
      executive_summary: '',
      table_of_contents: '',
      final_document: typeof raw === 'string' ? raw : JSON.stringify(raw),
      metadata: '',
      changelog: '',
    }
  }
}

// ---- ErrorBoundary ----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-slate-400 mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-emerald-600 text-white rounded-md text-sm hover:bg-emerald-500 transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---- Sub Components ----

function StepIndicator({ currentStep, steps }: { currentStep: number; steps: string[] }) {
  return (
    <div className="flex items-center gap-1 w-full max-w-2xl mx-auto">
      {steps.map((label, idx) => (
        <React.Fragment key={idx}>
          <div className="flex flex-col items-center gap-1">
            <div className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold border-2 transition-all duration-300',
              idx < currentStep
                ? 'bg-emerald-500 border-emerald-500 text-white'
                : idx === currentStep
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-800 border-slate-600 text-slate-500'
            )}>
              {idx < currentStep ? <CheckCircle className="h-4 w-4" /> : idx + 1}
            </div>
            <span className={cn(
              'text-[10px] whitespace-nowrap font-medium',
              idx <= currentStep ? 'text-emerald-300' : 'text-slate-500'
            )}>{label}</span>
          </div>
          {idx < steps.length - 1 && (
            <div className={cn(
              'flex-1 h-0.5 rounded-full mt-[-16px] transition-all duration-300',
              idx < currentStep ? 'bg-emerald-500' : 'bg-slate-700'
            )} />
          )}
        </React.Fragment>
      ))}
    </div>
  )
}

function GeneratingAnimation({ elapsedSeconds }: { elapsedSeconds: number }) {
  const [activeStep, setActiveStep] = useState(0)

  useEffect(() => {
    const timer1 = setTimeout(() => setActiveStep(1), 3000)
    const timer2 = setTimeout(() => setActiveStep(2), 8000)
    return () => {
      clearTimeout(timer1)
      clearTimeout(timer2)
    }
  }, [])

  const genSteps = [
    { label: 'Fetching GitHub context...', icon: <FiGithub className="h-5 w-5" />, color: 'text-blue-400', bgColor: 'bg-blue-500/10 border-blue-500/30' },
    { label: 'Gathering Slack feedback...', icon: <SiSlack className="h-5 w-5" />, color: 'text-purple-400', bgColor: 'bg-purple-500/10 border-purple-500/30' },
    { label: 'Coordinating and drafting documentation...', icon: <FiFileText className="h-5 w-5" />, color: 'text-emerald-400', bgColor: 'bg-emerald-500/10 border-emerald-500/30' },
  ]

  return (
    <div className="flex flex-col items-center gap-8 py-12 px-4">
      <div className="relative">
        <div className="w-20 h-20 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
          <Loader2 className="h-10 w-10 text-emerald-400 animate-spin" />
        </div>
      </div>

      <div className="space-y-3 w-full max-w-md">
        {genSteps.map((step, idx) => (
          <div
            key={idx}
            className={cn(
              'flex items-center gap-4 p-4 rounded-lg border transition-all duration-500',
              idx <= activeStep
                ? step.bgColor
                : 'bg-slate-800/30 border-slate-700/50 opacity-40'
            )}
          >
            <div className={cn(
              'transition-colors duration-300',
              idx <= activeStep ? step.color : 'text-slate-600'
            )}>
              {idx < activeStep
                ? <CheckCircle className="h-5 w-5 text-emerald-400" />
                : idx === activeStep
                  ? <Loader2 className="h-5 w-5 animate-spin" />
                  : step.icon
              }
            </div>
            <span className={cn(
              'text-sm font-medium',
              idx <= activeStep ? 'text-slate-200' : 'text-slate-500'
            )}>
              {step.label}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 text-slate-500 text-sm">
        <Clock className="h-4 w-4" />
        <span>{Math.floor(elapsedSeconds / 60)}:{(elapsedSeconds % 60).toString().padStart(2, '0')} elapsed</span>
      </div>
    </div>
  )
}

function FinalizingAnimation() {
  return (
    <div className="flex flex-col items-center gap-6 py-16 px-4">
      <div className="w-20 h-20 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
        <FileText className="h-10 w-10 text-emerald-400 animate-pulse" />
      </div>
      <div className="text-center">
        <h3 className="text-lg font-semibold text-white mb-2">Polishing and formatting your document...</h3>
        <p className="text-sm text-slate-400">Generating executive summary, table of contents, and final layout</p>
      </div>
      <Loader2 className="h-6 w-6 text-emerald-400 animate-spin" />
    </div>
  )
}

function DraftSectionPanel({
  title,
  content,
  icon,
  defaultOpen,
}: {
  title: string
  content: string
  icon: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen ?? false)

  if (!content) return null

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button className="flex items-center justify-between w-full px-4 py-3 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:border-slate-600/50 hover:bg-slate-800/80 transition-all text-left group">
          <div className="flex items-center gap-3">
            <span className="text-emerald-400">{icon}</span>
            <span className="text-sm font-medium text-slate-200">{title}</span>
          </div>
          {open
            ? <ChevronUp className="h-4 w-4 text-slate-400 group-hover:text-slate-300 transition-colors" />
            : <ChevronDown className="h-4 w-4 text-slate-400 group-hover:text-slate-300 transition-colors" />
          }
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 px-4 py-3 rounded-lg bg-slate-900/50 border border-slate-800">
          {renderMarkdown(content)}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function AgentStatusBar({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: COORDINATOR_ID, name: 'Documentation Coordinator', role: 'Orchestrator', color: 'emerald' },
    { id: FINALIZER_ID, name: 'Document Finalizer', role: 'Formatter', color: 'emerald' },
    { id: GITHUB_CONTEXT_ID, name: 'GitHub Context Agent', role: 'Sub-agent', color: 'blue' },
    { id: SLACK_FEEDBACK_ID, name: 'Slack Feedback Agent', role: 'Sub-agent', color: 'purple' },
  ]

  return (
    <Card className="bg-slate-800/30 border-slate-700/50">
      <CardHeader className="py-3 px-4">
        <CardTitle className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Agent Status</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-3 pt-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {agents.map((agent) => {
            const isActive = activeAgentId === agent.id
            const isSubAgent = agent.role === 'Sub-agent'
            return (
              <div
                key={agent.id}
                className={cn(
                  'flex items-center gap-2 p-2 rounded-md border text-xs transition-all',
                  isActive
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-slate-900/30 border-slate-700/30'
                )}
              >
                <span className={cn(
                  'w-2 h-2 rounded-full shrink-0',
                  isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                )} />
                <div className="min-w-0">
                  <div className={cn(
                    'font-medium truncate',
                    isActive ? 'text-emerald-300' : 'text-slate-400'
                  )}>{agent.name}</div>
                  <div className="text-slate-500">{isSubAgent ? 'Managed internally' : agent.role}</div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// ---- Main Page ----
export default function Page() {
  // State machine
  const [appState, setAppState] = useState<AppState>('input')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Form
  const [formData, setFormData] = useState<FormData>({
    repoName: '',
    docTopic: '',
    docType: 'API Reference',
    slackChannel: '',
    additionalContext: '',
  })

  // Sample data toggle
  const [showSample, setShowSample] = useState(false)

  // Draft
  const [draftData, setDraftData] = useState<DraftData | null>(null)
  const [editedDraft, setEditedDraft] = useState('')

  // Final
  const [finalData, setFinalData] = useState<FinalData | null>(null)
  const [artifactFiles, setArtifactFiles] = useState<ArtifactFile[]>([])

  // UI state
  const [error, setError] = useState<string | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-save draft to localStorage
  useEffect(() => {
    if (appState === 'reviewing' && editedDraft) {
      try {
        localStorage.setItem(STORAGE_KEY, editedDraft)
      } catch {
        // ignore
      }
    }
  }, [editedDraft, appState])

  // Load auto-saved draft on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved && appState === 'input') {
        // We don't auto-restore; user can choose to
      }
    } catch {
      // ignore
    }
  }, [])

  // Timer for generation
  useEffect(() => {
    if (appState === 'generating' || appState === 'finalizing') {
      setElapsedSeconds(0)
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1)
      }, 1000)
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }, [appState])

  // Sample data toggle handler
  useEffect(() => {
    if (showSample) {
      setFormData(SAMPLE_FORM)
      if (appState === 'input') {
        // Also show sample draft in review mode
        setDraftData(SAMPLE_DRAFT)
        setEditedDraft(SAMPLE_DRAFT.full_draft)
        setFinalData(SAMPLE_FINAL)
      }
    } else {
      if (appState === 'input') {
        setFormData({ repoName: '', docTopic: '', docType: 'API Reference', slackChannel: '', additionalContext: '' })
        setDraftData(null)
        setEditedDraft('')
        setFinalData(null)
      }
    }
  }, [showSample])

  // Word and character count
  const wordCount = editedDraft ? editedDraft.trim().split(/\s+/).filter(Boolean).length : 0
  const charCount = editedDraft ? editedDraft.length : 0

  // Step index for StepIndicator
  const stepIndex = appState === 'input' ? 0 : appState === 'generating' ? 1 : appState === 'reviewing' ? 2 : appState === 'finalizing' ? 3 : 4

  // Generate Draft
  const generateDraft = useCallback(async () => {
    setError(null)
    setAppState('generating')
    setActiveAgentId(COORDINATOR_ID)

    const message = `Generate technical documentation for the following:
Repository: ${formData.repoName}
Topic: ${formData.docTopic}
Type: ${formData.docType}
Slack Channel: ${formData.slackChannel || 'N/A'}
Additional Context: ${formData.additionalContext || 'None'}

Please fetch relevant GitHub context (issues, PRs, commits) and Slack discussions, then produce a comprehensive documentation draft.`

    try {
      const result = await callAIAgent(message, COORDINATOR_ID)
      setActiveAgentId(null)

      if (result.success) {
        const draft = handleDraftResponse(result)
        setDraftData(draft)
        setEditedDraft(draft.full_draft)
        setAppState('reviewing')
      } else {
        setError(result?.error ?? result?.response?.message ?? 'Failed to generate draft. Please try again.')
        setAppState('input')
      }
    } catch (err) {
      setActiveAgentId(null)
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
      setAppState('input')
    }
  }, [formData])

  // Finalize Document
  const finalizeDocument = useCallback(async () => {
    setError(null)
    setAppState('finalizing')
    setActiveAgentId(FINALIZER_ID)

    const message = `Please finalize and polish the following documentation draft:

${editedDraft}

Generate an executive summary, table of contents, format consistently, add metadata, and produce the final publication-ready document.`

    try {
      const result = await callAIAgent(message, FINALIZER_ID)
      setActiveAgentId(null)

      if (result.success) {
        const final = handleFinalResponse(result)
        setFinalData(final)

        const files = Array.isArray(result?.module_outputs?.artifact_files)
          ? result.module_outputs!.artifact_files
          : []
        setArtifactFiles(files as ArtifactFile[])

        setAppState('complete')

        // Clear auto-save
        try { localStorage.removeItem(STORAGE_KEY) } catch {}
      } else {
        setError(result?.error ?? result?.response?.message ?? 'Failed to finalize document. Please try again.')
        setAppState('reviewing')
      }
    } catch (err) {
      setActiveAgentId(null)
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
      setAppState('reviewing')
    }
  }, [editedDraft])

  // Copy to clipboard
  const handleCopy = useCallback(() => {
    const text = finalData?.final_document ?? ''
    if (text) {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }).catch(() => {
        // fallback
        const ta = document.createElement('textarea')
        ta.value = text
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      })
    }
  }, [finalData])

  // Download as Markdown
  const handleDownload = useCallback(() => {
    const text = finalData?.final_document ?? ''
    if (text) {
      const blob = new Blob([text], { type: 'text/markdown' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${formData.repoName.replace(/\//g, '-') || 'document'}-documentation.md`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }
  }, [finalData, formData.repoName])

  // Reset
  const handleReset = useCallback(() => {
    setAppState('input')
    setDraftData(null)
    setEditedDraft('')
    setFinalData(null)
    setArtifactFiles([])
    setError(null)
    setActiveAgentId(null)
    setShowSample(false)
    setFormData({ repoName: '', docTopic: '', docType: 'API Reference', slackChannel: '', additionalContext: '' })
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
  }, [])

  // Keyboard shortcut: Ctrl+Enter to submit
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        if (appState === 'input' && formData.repoName && formData.docTopic) {
          generateDraft()
        } else if (appState === 'reviewing' && editedDraft) {
          finalizeDocument()
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [appState, formData, editedDraft, generateDraft, finalizeDocument])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-950 text-white">
        {/* Header */}
        <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-sm sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                  <VscBook className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-white tracking-tight">DocFlow</h1>
                  <p className="text-[11px] text-slate-500 leading-none">Automated Technical Documentation Platform</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Label htmlFor="sample-toggle" className="text-xs text-slate-400 cursor-pointer">Sample Data</Label>
                  <Switch
                    id="sample-toggle"
                    checked={showSample}
                    onCheckedChange={setShowSample}
                    className="data-[state=checked]:bg-emerald-600"
                  />
                </div>
                {appState !== 'input' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="text-slate-400 hover:text-white hover:bg-slate-800 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                    New Document
                  </Button>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Step Indicator */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <StepIndicator
            currentStep={stepIndex}
            steps={['Configure', 'Generate', 'Review & Edit', 'Finalize', 'Complete']}
          />
        </div>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">

          {/* Error Display */}
          {error && (
            <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/30 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-red-300 font-medium">Error</p>
                <p className="text-sm text-red-400/80 mt-1">{error}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setError(null)}
                className="text-red-400 hover:text-red-300 hover:bg-red-500/10 text-xs shrink-0"
              >
                Dismiss
              </Button>
            </div>
          )}

          {/* STATE: Input */}
          {appState === 'input' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Input Form */}
              <div className="lg:col-span-2">
                <Card className="bg-slate-900/50 border-slate-700/50">
                  <CardHeader>
                    <CardTitle className="text-base text-white flex items-center gap-2">
                      <VscFileCode className="h-5 w-5 text-emerald-400" />
                      Documentation Request
                    </CardTitle>
                    <CardDescription className="text-slate-400">
                      Provide project details and documentation requirements. The AI coordinator will gather GitHub context and Slack feedback to generate a comprehensive draft.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {/* Repository Name */}
                    <div className="space-y-2">
                      <Label htmlFor="repo" className="text-sm text-slate-300 flex items-center gap-2">
                        <FiGithub className="h-3.5 w-3.5 text-blue-400" />
                        Repository / Project Name *
                      </Label>
                      <Input
                        id="repo"
                        placeholder="e.g., acme-corp/payment-gateway"
                        value={formData.repoName}
                        onChange={(e) => setFormData((prev) => ({ ...prev, repoName: e.target.value }))}
                        className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:ring-emerald-500/20"
                      />
                    </div>

                    {/* Documentation Topic */}
                    <div className="space-y-2">
                      <Label htmlFor="topic" className="text-sm text-slate-300 flex items-center gap-2">
                        <FiFileText className="h-3.5 w-3.5 text-emerald-400" />
                        Documentation Topic *
                      </Label>
                      <Input
                        id="topic"
                        placeholder="e.g., API docs for auth module"
                        value={formData.docTopic}
                        onChange={(e) => setFormData((prev) => ({ ...prev, docTopic: e.target.value }))}
                        className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:ring-emerald-500/20"
                      />
                    </div>

                    {/* Documentation Type */}
                    <div className="space-y-2">
                      <Label htmlFor="type" className="text-sm text-slate-300 flex items-center gap-2">
                        <FiHash className="h-3.5 w-3.5 text-emerald-400" />
                        Documentation Type
                      </Label>
                      <Select
                        value={formData.docType}
                        onValueChange={(val) => setFormData((prev) => ({ ...prev, docType: val }))}
                      >
                        <SelectTrigger className="bg-slate-800/50 border-slate-700 text-white focus:ring-emerald-500/20">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-800 border-slate-700">
                          <SelectItem value="API Reference" className="text-white focus:bg-slate-700 focus:text-white">API Reference</SelectItem>
                          <SelectItem value="Feature Documentation" className="text-white focus:bg-slate-700 focus:text-white">Feature Documentation</SelectItem>
                          <SelectItem value="Release Notes" className="text-white focus:bg-slate-700 focus:text-white">Release Notes</SelectItem>
                          <SelectItem value="Architecture Guide" className="text-white focus:bg-slate-700 focus:text-white">Architecture Guide</SelectItem>
                          <SelectItem value="Getting Started Guide" className="text-white focus:bg-slate-700 focus:text-white">Getting Started Guide</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Slack Channel */}
                    <div className="space-y-2">
                      <Label htmlFor="slack" className="text-sm text-slate-300 flex items-center gap-2">
                        <SiSlack className="h-3.5 w-3.5 text-purple-400" />
                        Slack Channel (optional)
                      </Label>
                      <Input
                        id="slack"
                        placeholder="e.g., #backend-engineering"
                        value={formData.slackChannel}
                        onChange={(e) => setFormData((prev) => ({ ...prev, slackChannel: e.target.value }))}
                        className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 focus:border-purple-500/50 focus:ring-purple-500/20"
                      />
                    </div>

                    {/* Additional Context */}
                    <div className="space-y-2">
                      <Label htmlFor="context" className="text-sm text-slate-300 flex items-center gap-2">
                        <FiMessageSquare className="h-3.5 w-3.5 text-slate-400" />
                        Additional Context (optional)
                      </Label>
                      <Textarea
                        id="context"
                        placeholder="Any extra instructions, focus areas, or context..."
                        value={formData.additionalContext}
                        onChange={(e) => setFormData((prev) => ({ ...prev, additionalContext: e.target.value }))}
                        rows={3}
                        className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:ring-emerald-500/20 resize-none"
                      />
                    </div>
                  </CardContent>
                  <CardFooter className="flex items-center justify-between">
                    <p className="text-xs text-slate-500">Press Ctrl+Enter to generate</p>
                    <Button
                      onClick={generateDraft}
                      disabled={!formData.repoName || !formData.docTopic}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white disabled:bg-slate-700 disabled:text-slate-500"
                    >
                      Generate Draft
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </CardFooter>
                </Card>
              </div>

              {/* Right Sidebar: Preview / Info */}
              <div className="space-y-4">
                <Card className="bg-slate-900/50 border-slate-700/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-slate-300">How it works</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs text-slate-400">
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0 text-blue-400 text-[10px] font-bold">1</div>
                      <div>
                        <p className="text-slate-300 font-medium">GitHub Context</p>
                        <p>Pulls recent PRs, issues, and commits relevant to your topic</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-purple-500/10 border border-purple-500/30 flex items-center justify-center shrink-0 text-purple-400 text-[10px] font-bold">2</div>
                      <div>
                        <p className="text-slate-300 font-medium">Slack Feedback</p>
                        <p>Gathers related team discussions and decisions</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-400 text-[10px] font-bold">3</div>
                      <div>
                        <p className="text-slate-300 font-medium">Draft Generation</p>
                        <p>Coordinator compiles everything into a structured documentation draft</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-400 text-[10px] font-bold">4</div>
                      <div>
                        <p className="text-slate-300 font-medium">Review, Edit & Finalize</p>
                        <p>You review and edit, then the finalizer polishes the output</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Sample Data Preview */}
                {showSample && draftData && (
                  <Card className="bg-slate-900/50 border-emerald-500/20">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm text-emerald-300 flex items-center gap-2">
                        <CheckCircle className="h-4 w-4" />
                        Sample Data Loaded
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-slate-400">
                      <p>Sample form data has been populated. Click "Generate Draft" to see the full workflow, or explore the sample review and final views below.</p>
                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setAppState('reviewing') }}
                          className="text-xs border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white"
                        >
                          View Draft Review
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setAppState('complete') }}
                          className="text-xs border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white"
                        >
                          View Final Doc
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* STATE: Generating */}
          {appState === 'generating' && (
            <Card className="bg-slate-900/50 border-slate-700/50 max-w-2xl mx-auto">
              <CardContent className="pt-6">
                <GeneratingAnimation elapsedSeconds={elapsedSeconds} />
              </CardContent>
            </Card>
          )}

          {/* STATE: Reviewing */}
          {appState === 'reviewing' && draftData && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Panel: Draft Sections */}
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-semibold text-slate-300">Draft Sections</h3>
                  <Badge variant="outline" className="text-emerald-400 border-emerald-500/30 bg-emerald-500/5 text-[10px]">
                    Generated
                  </Badge>
                </div>

                <ScrollArea className="h-[calc(100vh-280px)]">
                  <div className="space-y-2 pr-2">
                    <DraftSectionPanel
                      title="Overview"
                      content={draftData.overview}
                      icon={<VscBook className="h-4 w-4" />}
                      defaultOpen={true}
                    />
                    <DraftSectionPanel
                      title="Key Changes"
                      content={draftData.key_changes}
                      icon={<FileText className="h-4 w-4" />}
                    />
                    <DraftSectionPanel
                      title="API Reference"
                      content={draftData.api_reference}
                      icon={<VscFileCode className="h-4 w-4" />}
                    />
                    <DraftSectionPanel
                      title="Discussion Summary"
                      content={draftData.discussion_summary}
                      icon={<SiSlack className="h-4 w-4" />}
                    />
                    <DraftSectionPanel
                      title="Action Items"
                      content={draftData.action_items}
                      icon={<CheckCircle className="h-4 w-4" />}
                    />
                  </div>
                </ScrollArea>
              </div>

              {/* Right Panel: Editable Draft */}
              <div className="lg:col-span-8 flex flex-col">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-300">Full Draft Editor</h3>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setAppState('input')
                        setDraftData(null)
                        setEditedDraft('')
                      }}
                      className="text-slate-400 hover:text-white hover:bg-slate-800 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                      Regenerate
                    </Button>
                  </div>
                </div>

                <Card className="bg-slate-900/50 border-slate-700/50 flex-1 flex flex-col">
                  <CardContent className="pt-4 flex-1 flex flex-col">
                    <Textarea
                      ref={textareaRef}
                      value={editedDraft}
                      onChange={(e) => setEditedDraft(e.target.value)}
                      className="flex-1 min-h-[400px] bg-slate-800/30 border-slate-700/50 text-slate-200 font-mono text-sm resize-none focus:border-emerald-500/50 focus:ring-emerald-500/20 leading-relaxed"
                      placeholder="Your documentation draft will appear here..."
                    />

                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-800">
                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        <span>{wordCount.toLocaleString()} words</span>
                        <span>{charCount.toLocaleString()} characters</span>
                        <span className="text-emerald-500/60">Auto-saved</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-600 hidden sm:inline">Ctrl+Enter</span>
                        <Button
                          onClick={finalizeDocument}
                          disabled={!editedDraft.trim()}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white disabled:bg-slate-700 disabled:text-slate-500"
                        >
                          Finalize & Publish
                          <ArrowRight className="h-4 w-4 ml-2" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* STATE: Finalizing */}
          {appState === 'finalizing' && (
            <Card className="bg-slate-900/50 border-slate-700/50 max-w-2xl mx-auto">
              <CardContent className="pt-6">
                <FinalizingAnimation />
              </CardContent>
            </Card>
          )}

          {/* STATE: Complete */}
          {appState === 'complete' && finalData && (
            <div className="space-y-6">
              {/* Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Document Finalized
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopy}
                    className="border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white text-xs"
                  >
                    {copied
                      ? <><CheckCircle className="h-3.5 w-3.5 mr-1.5 text-emerald-400" /> Copied</>
                      : <><Copy className="h-3.5 w-3.5 mr-1.5" /> Copy to Clipboard</>
                    }
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownload}
                    className="border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white text-xs"
                  >
                    <Download className="h-3.5 w-3.5 mr-1.5" />
                    Download Markdown
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleReset}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                    Start New Document
                  </Button>
                </div>
              </div>

              {/* Artifact Files */}
              {artifactFiles.length > 0 && (
                <Card className="bg-slate-900/50 border-blue-500/30">
                  <CardHeader className="py-3 px-4">
                    <CardTitle className="text-sm text-blue-300 flex items-center gap-2">
                      <Download className="h-4 w-4" />
                      Generated Files
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-3 pt-0">
                    <div className="flex flex-wrap gap-2">
                      {artifactFiles.map((file, idx) => (
                        <a
                          key={idx}
                          href={file.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 px-3 py-2 bg-blue-500/10 border border-blue-500/20 rounded-md hover:bg-blue-500/20 transition-colors text-sm text-blue-300"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {file.name || `File ${idx + 1}`}
                          {file.format_type && (
                            <Badge variant="outline" className="text-[10px] border-blue-500/30 text-blue-400">{file.format_type}</Badge>
                          )}
                        </a>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Sidebar: TOC + Metadata */}
                <div className="lg:col-span-3 space-y-4">
                  {/* Executive Summary */}
                  {finalData.executive_summary && (
                    <Card className="bg-slate-900/50 border-emerald-500/20">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-emerald-300">Executive Summary</CardTitle>
                      </CardHeader>
                      <CardContent className="text-sm text-slate-300 leading-relaxed">
                        {renderMarkdown(finalData.executive_summary)}
                      </CardContent>
                    </Card>
                  )}

                  {/* Table of Contents */}
                  {finalData.table_of_contents && (
                    <Card className="bg-slate-900/50 border-slate-700/50">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-300">Table of Contents</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xs text-slate-400 space-y-1">
                          {finalData.table_of_contents.split('\n').map((line, idx) => {
                            const indent = (line.match(/^\s*/)?.[0]?.length ?? 0) * 4
                            const clean = line.trim()
                            if (!clean) return null
                            return (
                              <div key={idx} style={{ paddingLeft: `${indent}px` }} className="py-0.5">
                                {formatInline(clean)}
                              </div>
                            )
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Metadata */}
                  {finalData.metadata && (
                    <Card className="bg-slate-900/50 border-slate-700/50">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-300">Metadata</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xs text-slate-400 space-y-1.5">
                          {finalData.metadata.split(/[|,]/).map((part, idx) => {
                            const trimmed = part.trim()
                            if (!trimmed) return null
                            const colonIdx = trimmed.indexOf(':')
                            if (colonIdx > -1) {
                              return (
                                <div key={idx} className="flex items-start gap-1">
                                  <span className="font-medium text-slate-300 whitespace-nowrap">{trimmed.slice(0, colonIdx + 1)}</span>
                                  <span>{trimmed.slice(colonIdx + 1).trim()}</span>
                                </div>
                              )
                            }
                            return <div key={idx}>{trimmed}</div>
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* Main Content: Final Document */}
                <div className="lg:col-span-9">
                  <Card className="bg-slate-900/50 border-slate-700/50">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base text-white flex items-center gap-2">
                          <FileText className="h-5 w-5 text-emerald-400" />
                          Final Document
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="h-[calc(100vh-400px)] min-h-[400px]">
                        <div className="prose-sm max-w-none pr-4">
                          {renderMarkdown(finalData.final_document)}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>

                  {/* Changelog */}
                  {finalData.changelog && (
                    <Card className="bg-slate-900/50 border-slate-700/50 mt-4">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-300 flex items-center gap-2">
                          <Clock className="h-4 w-4 text-slate-400" />
                          Changelog
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {renderMarkdown(finalData.changelog)}
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Agent Status Footer */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
          <AgentStatusBar activeAgentId={activeAgentId} />
        </div>
      </div>
    </ErrorBoundary>
  )
}
