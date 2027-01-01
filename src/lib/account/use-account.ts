import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { User } from "@supabase/supabase-js"
import { clearReturn, getClient, hasSavedSession, isReturning, returnAddress } from "./client"
import { cleanName, PROFILE_COLUMNS, readProfile, type Profile, type ProfileEdit } from "./profile"

/**
 * out: not signed in. new: signed in with Google but no Saap Seedhi account yet.
 * stuck: signed in, but the account could not be loaded.
 */
export type AccountStatus = "loading" | "out" | "new" | "ready" | "stuck"

export type Account = {
  status: AccountStatus
  profile: Profile | null
  email: string
  suggestedName: string
  /** Set when the player has just come back from Google, so the game can show what happened. */
  returned: boolean
  error: string | null
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  retry: () => Promise<void>
  create: (first: Required<ProfileEdit>) => Promise<boolean>
  save: (edit: ProfileEdit) => Promise<boolean>
  remove: () => Promise<boolean>
  recordGame: (won: boolean) => Promise<void>
}

const OFFLINE = "Couldn't reach your account. Check your connection and try again."

function suggestName(user: User | null): string {
  const meta = user?.user_metadata ?? {}
  const full = String(meta.given_name ?? meta.full_name ?? meta.name ?? "")
  return cleanName(full.trim().split(/\s+/)[0] ?? "")
}

export function useAccount(): Account {
  const [status, setStatus] = useState<AccountStatus>(() => (hasSavedSession() || isReturning() ? "loading" : "out"))
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [returned, setReturned] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const startedRef = useRef(false)

  const goOut = useCallback(() => {
    setUser(null)
    setProfile(null)
    setStatus("out")
  }, [])

  const load = useCallback(async () => {
    setStatus("loading")
    setError(null)
    try {
      const sb = await getClient()
      const { data, error: sessionError } = await sb.auth.getSession()
      const signedIn = data.session?.user ?? null
      if (!signedIn) {
        goOut()
        // A saved login that could not be refreshed offline is still there, so offer another try.
        if (sessionError && hasSavedSession()) {
          setStatus("stuck")
          setError(OFFLINE)
        }
        return false
      }
      setUser(signedIn)
      const row = await sb.from("saap_profiles").select(PROFILE_COLUMNS).eq("user_id", signedIn.id).maybeSingle()
      if (row.error) throw row.error
      setProfile(row.data ? readProfile(row.data) : null)
      setStatus(row.data ? "ready" : "new")
      return true
    } catch {
      setStatus("stuck")
      setError(OFFLINE)
      return true
    }
  }, [goOut])

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    const back = isReturning()
    if (!back && !hasSavedSession()) return
    void load().then((signedIn) => {
      if (!back) return
      clearReturn()
      setReturned(true)
      if (!signedIn) setError("Google sign-in didn't finish. Please try again.")
    })
  }, [load])

  // Logging out somewhere else, or an expired login, should show here too.
  useEffect(() => {
    if (!user) return
    let stop = () => {}
    let gone = false
    void getClient().then((sb) => {
      if (gone) return
      const { data } = sb.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") goOut()
      })
      stop = () => data.subscription.unsubscribe()
    })
    return () => {
      gone = true
      stop()
    }
  }, [user, goOut])

  const signIn = useCallback(async () => {
    setError(null)
    try {
      const sb = await getClient()
      const { error: failed } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: returnAddress(), queryParams: { prompt: "select_account" } },
      })
      if (failed) throw failed
    } catch {
      setError("Couldn't open Google sign-in. Check your connection and try again.")
    }
  }, [])

  const signOut = useCallback(async () => {
    setError(null)
    try {
      const sb = await getClient()
      // "local" signs out of this game only. The default would also log them out of Safarpolis.
      await sb.auth.signOut({ scope: "local" })
    } catch {
      /* the saved login is cleared either way */
    }
    goOut()
  }, [goOut])

  const userId = user?.id

  const create = useCallback(
    async (first: Required<ProfileEdit>) => {
      if (!userId) return false
      setError(null)
      try {
        const sb = await getClient()
        const row = await sb
          .from("saap_profiles")
          .insert({ ...first, name: cleanName(first.name), user_id: userId })
          .select(PROFILE_COLUMNS)
          .single()
        // Already created on another phone: use that account.
        if (row.error?.code === "23505") return await load()
        if (row.error) throw row.error
        setProfile(readProfile(row.data))
        setStatus("ready")
        return true
      } catch {
        setError("Couldn't create your account. Please try again.")
        return false
      }
    },
    [userId, load],
  )

  const save = useCallback(
    async (edit: ProfileEdit) => {
      if (!userId) return false
      setError(null)
      try {
        const sb = await getClient()
        const next = edit.name === undefined ? edit : { ...edit, name: cleanName(edit.name) }
        const row = await sb.from("saap_profiles").update(next).eq("user_id", userId).select(PROFILE_COLUMNS).single()
        if (row.error) throw row.error
        setProfile(readProfile(row.data))
        return true
      } catch {
        setError("Couldn't save that change. Please try again.")
        return false
      }
    },
    [userId],
  )

  const remove = useCallback(async () => {
    if (!userId) return false
    setError(null)
    try {
      const sb = await getClient()
      const { error: failed } = await sb.from("saap_profiles").delete().eq("user_id", userId)
      if (failed) throw failed
    } catch {
      setError("Couldn't delete your account. Please try again.")
      return false
    }
    await signOut()
    return true
  }, [userId, signOut])

  const recordGame = useCallback(async (won: boolean) => {
    try {
      const sb = await getClient()
      const row = await sb.rpc("saap_record_game", { won }).maybeSingle()
      if (row.error) throw row.error
      if (row.data) setProfile(readProfile(row.data as Record<string, unknown>))
    } catch {
      setError("Your last game couldn't be added to your stats.")
    }
  }, [])

  const retry = useCallback(async () => {
    await load()
  }, [load])

  return useMemo(
    () => ({
      status,
      profile,
      email: user?.email ?? "",
      suggestedName: suggestName(user),
      returned,
      error,
      signIn,
      signOut,
      retry,
      create,
      save,
      remove,
      recordGame,
    }),
    [status, profile, user, returned, error, signIn, signOut, retry, create, save, remove, recordGame],
  )
}
