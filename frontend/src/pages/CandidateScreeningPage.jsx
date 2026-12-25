
import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams } from 'react-router-dom'
import {
  ConversationProvider,
  useConversation,
  useConversationInput,
} from '@elevenlabs/react'

const API = '/api/v1'

function Interview({ token, jobTitle }) {
  const [messages, setMessages] = useState([])
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [completed, setCompleted] = useState(false)

  const messageSaveQueue = useRef(Promise.resolve())

  const handleMessage = useCallback((event) => {
    const text =
      typeof event === 'string'
        ? event
        : event?.message || event?.text || ''

    if (!text.trim()) return

    const source = String(
      event?.source || event?.role || 'ai'
    ).toLowerCase()

    const role =
      source.includes('user') || source.includes('candidate')
        ? 'CANDIDATE'
        : 'AI'

    setMessages(previous => [
      ...previous,
      {
        id: Date.now() + Math.random(),
        role: role === 'CANDIDATE' ? 'You' : 'AI Interviewer',
        text,
      },
    ])

    messageSaveQueue.current = messageSaveQueue.current
      .then(() =>
        fetch(`${API}/candidate-screening/${token}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role, text }),
        })
      )
      .then(async response => {
        if (!response.ok) throw new Error(await response.text())
      })
      .catch(err => {
        console.error('Message save failed:', err)
      })
  }, [token])

  const handleConnect = useCallback(async () => {
    try {
      const response = await fetch(
        `${API}/candidate-screening/${token}/started`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      )

      if (!response.ok) {
        throw new Error(await response.text())
      }

      console.log('Screening call successfully started.')
    } catch (err) {
      console.error('Could not confirm screening start:', err)
      setError('Could not confirm the interview connection. Please contact HR.')
    }
  }, [token])

  const {
    startSession,
    endSession,
    status,
    isSpeaking,
  } = useConversation({
    onConnect: handleConnect,
    onMessage: handleMessage,
    onError: err => setError(String(err)),
  })

  const { isMuted, setMuted } = useConversationInput()

  async function startInterview() {
    try {
      setError('')
      setStarting(true)

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      })

      stream.getTracks().forEach(track => track.stop())

      const response = await fetch(
        `${API}/candidate-screening/${token}/session`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ granted: true }),
        }
      )

      if (!response.ok) throw new Error(await response.text())

      const data = await response.json()

      if (!data.signed_url) {
        throw new Error('ElevenLabs did not return a session URL.')
      }

      await startSession({ signedUrl: data.signed_url })
    } catch (err) {
      setError(err.message || 'Could not start the interview.')
    } finally {
      setStarting(false)
    }
  }

  
  async function finishInterview() {
    try {
      setError('')
      setFinishing(true)

    // End the ElevenLabs session, but don't let an SDK error
    // prevent NexHire from receiving the completion request.
      try {
        await endSession()
        console.log('ElevenLabs session ended.')
      } catch (err) {
        console.error('ElevenLabs endSession error:', err)
      }

    // Wait until all received messages have been saved.
      await messageSaveQueue.current

      console.log('Sending screening completion request...')

      const response = await fetch(
        `${API}/candidate-screening/${token}/complete`,
        { method: 'POST' }
      )

      const responseText = await response.text()

      console.log('Completion endpoint response:', response.status, responseText)

      if (!response.ok) {
        throw new Error(responseText || 'Screening completion failed.')
      }

      setCompleted(true)

    } catch (err) {
      console.error('Screening completion failed:', err)
      setError(err.message || 'Could not complete the interview.')
    } finally {
      setFinishing(false)
    }
  }


  if (completed) {
    return (
      <div className="min-h-screen bg-slate-950 p-6 text-white">
        <div className="mx-auto max-w-xl rounded-2xl bg-slate-900 p-8 text-center md:p-10">
          <div className="mb-5 text-6xl">✅</div>
          <h1 className="text-2xl font-bold">Interview Completed</h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Your AI interview has been submitted successfully.
            Thank you for your time. HR will review your interview
            and contact you regarding the next steps.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 p-5 text-white md:p-10">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold">AI Voice Interview</h1>
        <p className="mt-2 text-slate-400">{jobTitle}</p>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl bg-slate-900 p-7">
            <div className="py-8 text-center">
              <div className="mb-5 text-6xl">🎙️</div>
              <h2 className="text-xl font-semibold">
                {status === 'connected'
                  ? isSpeaking
                    ? 'AI is speaking...'
                    : 'Listening to you...'
                  : status === 'connecting'
                    ? 'Connecting to ElevenLabs...'
                    : 'Your interview is ready'}
              </h2>
              <p className="mt-3 text-sm text-slate-400">
                Speak naturally. The AI interviewer will ask you questions.
              </p>
            </div>

            {status !== 'connected' ? (
              <button
                onClick={startInterview}
                disabled={starting || status === 'connecting' || finishing}
                className="w-full rounded-lg bg-blue-600 p-4 font-semibold disabled:opacity-50"
              >
                {starting || status === 'connecting'
                  ? 'Connecting...'
                  : 'Start AI Interview'}
              </button>
            ) : (
              <div className="flex gap-3">
                <button
                  onClick={() => setMuted(!isMuted)}
                  disabled={finishing}
                  className="flex-1 rounded-lg bg-slate-700 p-3 disabled:opacity-50"
                >
                  {isMuted ? 'Unmute' : 'Mute'}
                </button>
                <button
                  onClick={finishInterview}
                  disabled={finishing}
                  className="flex-1 rounded-lg bg-red-600 p-3 disabled:opacity-50"
                >
                  {finishing ? 'Submitting...' : 'End Interview'}
                </button>
              </div>
            )}

            {error && (
              <p className="mt-4 whitespace-pre-wrap text-sm text-red-400">
                {error}
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-slate-900 p-6">
            <h2 className="mb-4 text-xl font-semibold">Live Conversation</h2>
            <div className="h-80 space-y-4 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Conversation messages will appear here when the interview starts.
                </p>
              ) : (
                messages.map(message => (
                  <div
                    key={message.id}
                    className={`rounded-xl p-4 ${
                      message.role === 'You'
                        ? 'ml-6 bg-blue-900/50'
                        : 'mr-6 bg-slate-800'
                    }`}
                  >
                    <p className="mb-2 text-xs font-bold text-blue-300">
                      {message.role}
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-6">
                      {message.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function CandidateScreeningContent({ token }) {
  const [candidate, setCandidate] = useState(null)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)

  useEffect(() => {
    let active = true

    fetch(`${API}/candidate-screening/${token}`)
      .then(async response => {
        if (!response.ok) {
          throw new Error('This interview link is invalid or expired.')
        }
        return response.json()
      })
      .then(data => {
        if (active) setCandidate(data)
      })
      .catch(err => {
        if (active) setError(err.message)
      })

    return () => {
      active = false
    }
  }, [token])

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-white">
        {error}
      </div>
    )
  }

  if (!candidate) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Loading interview...
      </div>
    )
  }

  if (candidate.call_status === 'COMPLETED') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-white">
        <div className="max-w-xl rounded-2xl bg-slate-900 p-8 text-center">
          <div className="mb-5 text-5xl">✅</div>
          <h1 className="text-2xl font-bold">Interview Completed</h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Your interview has been submitted successfully.
            Thank you for your time. HR will review your interview
            and contact you regarding the next steps.
          </p>
        </div>
      </div>
    )
  }

  if (
    candidate.call_status === 'CANCELLED' ||
    candidate.call_status === 'FAILED'
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-white">
        This interview is no longer available. Please contact HR.
      </div>
    )
  }

  if (candidate.consent_status === 'DECLINED') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-white">
        Consent was declined. Please contact HR.
      </div>
    )
  }

  if (
    candidate.call_status === 'IN_PROGRESS' 
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-8 text-white">
        <div className="max-w-lg rounded-2xl bg-slate-900 p-8 text-center">
          <h1 className="text-2xl font-bold">Interview Already Started</h1>
          <p className="mt-4 text-slate-400">
            This interview link has already been used. Please contact HR if
            you need assistance.
          </p>
        </div>
      </div>
    )
  }

  if (!consent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-white">
        <div className="w-full max-w-xl rounded-2xl bg-slate-900 p-8">
          <h1 className="text-2xl font-bold">AI Screening Interview</h1>
          <p className="mt-3 text-slate-300">
            Position: {candidate.job_title}
          </p>
          <p className="mt-6 leading-7 text-slate-300">
            This interview uses an AI voice assistant. With your permission,
            the conversation will be recorded and transcribed for HR review.
          </p>

          <label className="mt-6 flex items-start gap-3 text-slate-300">
            <input
              type="checkbox"
              checked={consent}
              onChange={e => setConsent(e.target.checked)}
              className="mt-1"
            />
            <span>
              I consent to the recording and transcription of this interview.
            </span>
          </label>

          <button
            disabled={!consent}
            onClick={() => setConsent(true)}
            className="mt-6 w-full rounded-lg bg-blue-600 p-3 font-semibold disabled:opacity-40"
          >
            Continue
          </button>
        </div>
      </div>
    )
  }

  return (
    <Interview token={token} jobTitle={candidate.job_title} />
  )
}

export default function CandidateScreeningPage() {
  const { token } = useParams()

  return (
    <ConversationProvider>
      <CandidateScreeningContent token={token} />
    </ConversationProvider>
  )
}
