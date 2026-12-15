import { useMemo, useState } from 'react'
import { MapPin, RefreshCw, AlertCircle, Plus, Trophy, Footprints } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { WeatherCard } from '../components/WeatherCard'
import { AttendanceBanner } from '../components/AttendanceBanner'
import { RunActions } from '../components/RunActions'
import { ParcoursVoteRow } from '../components/ParcoursVoteRow'
import { ParticipantsTable, type PresenceRow } from '../components/ParticipantsTable'
import { DeclareRunModal } from '../components/DeclareRunModal'
import { OfflineBanner } from '../components/OfflineBanner'
import { WhatsNew } from '../components/WhatsNew'
import { PushAdoptionCard } from '../components/PushAdoptionCard'
import { Button } from '../components/ui/Button'
import { Card, CardContent } from '../components/ui/Card'
import { LoginForm } from '../components/Auth'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../hooks/useAuth'
import { useWeather } from '../hooks/useWeather'
import { useParcours } from '../hooks/useParcours'
import { useParcoursVotes } from '../hooks/useParcoursVotes'
import { useAttendance } from '../hooks/useAttendance'
import { useProfiles } from '../hooks/useProfiles'
import { useLastRun } from '../hooks/useLastRun'
import { mergePresenceRows } from '../services/presenceRows'
import { formatRunDay } from '../services/history'
import { getRunForecast, getRunWindow, daysUntilRun } from '../services/weatherApi'
import { useTargetWednesday } from '../hooks/useTargetWednesday'
import type { RunChoice } from '../hooks/useHistory'
import type { DeclareRunTarget } from '../components/DeclareRunModal'

/**
 * Squelette de l'accueil pendant la première vague de données.
 *
 * Sans lui, chaque bloc s'insérait à son rythme : la carte météo poussait le
 * tableau, le rappel de sortie poussait tout le reste, et la page sautait
 * pendant plusieurs centaines de millisecondes (CLS mesuré > 0,4 sur mobile).
 * Une seule silhouette, remplacée en une fois, évite ce mouvement.
 *
 * Les hauteurs imitent les blocs réels (bandeau de présence, tableau, météo)
 * pour que le remplacement ne décale rien.
 */
function HomeSkeleton() {
  return (
    <div role="status" aria-label="Chargement de l’accueil" className="space-y-6">
      <div className="h-32 animate-pulse rounded-xl bg-gray-200/70" />
      <div className="space-y-3">
        <div className="h-6 w-36 animate-pulse rounded bg-gray-200/70" />
        <div className="h-52 animate-pulse rounded-xl bg-gray-200/70" />
      </div>
      <div className="h-44 animate-pulse rounded-xl bg-gray-200/70" />
    </div>
  )
}

export function Home() {
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const { parcoursList, loading: parcoursLoading } = useParcours()
  const {
    weather,
    loading: weatherLoading,
    error: weatherError,
    refresh: refreshWeather,
    fetchedAt,
  } = useWeather()

  // Horloge partagée : bascule sur le run suivant à 14h le mercredi
  const { weekKey, date: targetWednesday } = useTargetWednesday()
  // Une seule carte de tracé ouverte à la fois.
  const [openMapId, setOpenMapId] = useState<string | null>(null)
  const parcoursIds = useMemo(() => parcoursList.map((p) => p.id), [parcoursList])
  const parcoursNames = useMemo(() => {
    const names: Record<string, string> = {}
    for (const p of parcoursList) names[p.id] = p.name
    return names
  }, [parcoursList])

  const {
    myStatus,
    attendees,
    loading: attendanceLoading,
    saving: attendanceSaving,
    error: attendanceError,
    setMyStatus,
    showParcours,
  } = useAttendance()

  /**
   * L'annuaire complet : il permet d'afficher aussi les personnes qui n'ont
   * pas répondu. Échec silencieux → on retombe sur les seules réponses.
   */
  const { profiles, loading: profilesLoading } = useProfiles(isAuthenticated)

  /**
   * La sortie la plus récente encore déclarable (jusqu'au mercredi suivant
   * 14h, ou dès 12h30 le jour du run). Sert de rappel sur l'accueil : sans
   * ça, il fallait penser à ouvrir l'historique dans la semaine.
   */
  const lastRun = useLastRun(isAuthenticated ? (user?.id ?? null) : null)
  /**
   * Première vague : présences, annuaire et sortie à déclarer arrivent
   * ensemble. On attend qu'elles soient là pour peindre le contenu en une
   * fois, plutôt que d'insérer une carte puis une autre au milieu de la page.
   */
  const firstLoad = attendanceLoading || profilesLoading || lastRun.loading
  const [declaringLastRun, setDeclaringLastRun] = useState(false)

  /**
   * Ce que la modale attend. Sur l'accueil, il n'y a ni présence ni vote à
   * afficher : seule la date et la sortie éventuelle comptent.
   */
  const lastRunTarget = useMemo<DeclareRunTarget | null>(() => {
    if (lastRun.weekKey == null) return null
    return {
      weekKey: lastRun.weekKey,
      dateLabel: formatRunDay(lastRun.weekKey),
      myRun: lastRun.myRun
        ? {
            parcoursId: lastRun.myRun.parcours_id,
            parcoursName: lastRun.myRun.parcours_name,
            source: lastRun.myRun.source,
            distanceKm: lastRun.myRun.distance_km,
            elevationGainM: lastRun.myRun.elevation_gain_m,
            durationSeconds: lastRun.myRun.duration_seconds,
          }
        : null,
      votedParcoursId: null,
    }
  }, [lastRun.weekKey, lastRun.myRun])

  const handleDeclareLastRun = async (choice: RunChoice): Promise<boolean> => {
    const ok = await lastRun.declare(choice)
    if (ok) setDeclaringLastRun(false)
    return ok
  }

  /**
   * Qui a dit « je viens ». Passe aux votes pour qu'un choix d'un absent
   * soit retiré du décompte immédiatement, sans attendre le polling.
   *
   * `undefined` = présences pas encore disponibles. On laisse alors le hook
   * utiliser sa propre requête (puis compter tout en dernier recours), au
   * lieu de faire autorité avec une liste vide qui effacerait les votes.
   */
  const goingUserNumbers = useMemo<number[] | undefined>(() => {
    if (attendanceLoading) return undefined
    if (attendanceError && attendees.length === 0) return undefined
    return attendees.filter((a) => a.status === 'going').map((a) => a.userNumber)
  }, [attendees, attendanceLoading, attendanceError])

  const {
    tallies,
    myChoice,
    choiceOf,
    savingParcoursId,
    error: votesError,
    toggleChoice,
    rankedParcoursIds,
    winners,
    isTie,
  } = useParcoursVotes(parcoursIds, parcoursNames, goingUserNumbers)

  const parcoursById = useMemo(() => new Map(parcoursList.map((p) => [p.id, p])), [parcoursList])

  const rankedParcours = useMemo(
    () => rankedParcoursIds.map((id) => parcoursById.get(id)).filter((p) => p != null),
    [rankedParcoursIds, parcoursById]
  )

  /** Noms des parcours à égalité, pour le bandeau d'explication */
  const tieNames = useMemo(
    () => winners.map((id) => parcoursNames[id]).filter(Boolean),
    [winners, parcoursNames]
  )

  const tieVotes = isTie ? (tallies[winners[0]]?.yes ?? 0) : 0

  /**
   * Une ligne par personne du groupe : présents, absents, et sans réponse.
   * Les choix de parcours ne sont lus que pour ceux qui viennent — un vote
   * résiduel d'un absent ne doit jamais apparaître ici.
   *
   * Les profils dormants (4 semaines sans ouverture) sortent du tableau ; la
   * personne connectée reste toujours visible, même si son horodatage est en
   * retard sur cet appareil.
   */
  const presenceRows = useMemo<PresenceRow[]>(
    () =>
      mergePresenceRows(
        profiles,
        attendees,
        (userNumber) => {
          const chosenId = choiceOf(userNumber)
          return chosenId ? (parcoursById.get(chosenId)?.name ?? null) : null
        },
        { keep: user?.id ?? null }
      ),
    [profiles, attendees, choiceOf, parcoursById, user?.id]
  )

  /** Prévision du jour du run à 12h30 ; null si hors couverture API */
  const runForecast = useMemo(() => {
    if (!weather) return null
    return getRunForecast(weather)
  }, [weather])

  /**
   * Heures 11h → 14h autour du run, pour le bandeau « Autour de 12h30 ».
   * Vide quand il n'y a pas de prévision du run : on n'affiche pas des heures
   * sans le point de référence.
   */
  const runWindow = useMemo(() => {
    if (!weather || !runForecast) return []
    return getRunWindow(weather)
  }, [weather, runForecast])

  const hasForecast = runForecast !== null

  /** Combien de jours avant le run (pour l'affichage "dans N jours") */
  // Recalculé à chaque bascule de semaine : daysUntilRun lit l'horloge.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const daysToRun = useMemo(() => daysUntilRun(), [weekKey])

  /** La date du run est dite une seule fois, ici : « Mercredi 28 octobre · 12h30 · dans 3 jours » */
  const runSubtitle = useMemo(() => {
    const date = targetWednesday.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
    const label = date.charAt(0).toUpperCase() + date.slice(1)
    const when =
      daysToRun === 0 ? "aujourd'hui" : `dans ${daysToRun} ${daysToRun > 1 ? 'jours' : 'jour'}`
    return `${label} · 12h30 · ${when}`
  }, [targetWednesday, daysToRun])

  /** Ancienneté des données : "à l'instant", "il y a 12 min", "il y a 2 h" */
  const weatherFreshness = useMemo(() => {
    if (!fetchedAt) return null
    const minutes = Math.floor((Date.now() - fetchedAt) / 60_000)
    if (minutes < 2) return 'à l’instant'
    if (minutes < 60) return `il y a ${minutes} min`
    const hours = Math.floor(minutes / 60)
    return `il y a ${hours} h`
  }, [fetchedAt])

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-primary shrink-0">HappyRunners</h1>
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            {isAuthenticated && (
              <Button
                variant="accent"
                size="sm"
                onClick={() => navigate('/parcours')}
                aria-label="Gérer les parcours"
                title="Gérer les parcours"
                className="px-2 sm:px-3 shrink-0"
              >
                <MapPin className="w-4 h-4" />
                <span className="hidden sm:inline ml-1">Parcours</span>
              </Button>
            )}
            <div className="min-w-0 shrink">
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 pb-24 space-y-6">
        {!isAuthenticated && (
          <div className="flex justify-center py-8">
            <LoginForm />
          </div>
        )}

        {isAuthenticated && (firstLoad ? <HomeSkeleton /> : (
          <>
            {/* Les nouveautés du dernier déploiement, une fois par appareil.
                Au-dessus du reste : c'est un signal, il ne doit pas se perdre
                sous la météo. Il disparaît dès qu'on l'a ouvert. */}
            <WhatsNew />

            {/* Hors ligne : l'accueil relit son dernier instantané et le dit.
                Le bandeau ne s'affiche que si le navigateur se sait déconnecté. */}
            <OfflineBanner />

            {/* 1. Je viens ou pas ? La date n'est dite qu'ici. */}
            <div className="space-y-2">
              <AttendanceBanner
                myStatus={myStatus}
                saving={attendanceSaving}
                subtitle={runSubtitle}
                onChange={(s) => void setMyStatus(s)}
              />
              <RunActions weekKey={weekKey} />
            </div>

            {/* Le rappel de la sortie passée : visible tant qu'elle n'est pas
                déclarée, dès 12h30 le jour du run et jusqu'au mercredi
                suivant 14h. La correction et le retrait restent dans
                l'historique. */}
            {lastRunTarget &&
              !lastRun.loading &&
              !lastRun.error &&
              !lastRun.myRun &&
              !lastRun.dismissed && (
                <div className="rounded-xl border border-accent/20 bg-accent-light p-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <Footprints className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900">
                        Tu as couru le {lastRunTarget.dateLabel.toLowerCase()} ?
                      </p>
                      <p className="mt-1 text-sm text-gray-600">
                        Indique ton parcours : il comptera dans ton historique.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          variant="accent"
                          size="sm"
                          onClick={() => setDeclaringLastRun(true)}
                        >
                          Indiquer mon parcours
                        </Button>
                        {/* Répond « je n'ai pas couru » pour cette semaine :
                            la réponse part en base, par personne, donc elle
                            suit la personne d'un téléphone à l'autre. */}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={lastRun.dismiss}
                        >
                          Je n’ai pas couru
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            {/* 2. Qui vient ? Le groupe avant la météo et les parcours :
                c'est l'information qu'on vient chercher en ouvrant l'app. */}
            {presenceRows.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-3">Qui vient ?</h2>
                <ParticipantsTable
                  rows={presenceRows}
                  currentUserNumber={user?.id}
                />
              </div>
            )}

            {/* Installation puis notifications : la carte suit son rythme
                (une semaine, trois refus) et disparaît une fois abonné. */}
            <PushAdoptionCard />

            {attendanceError && (
              <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {attendanceError}
              </div>
            )}

            {/* Météo */}
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Météo pour la course</h2>
                  {/* Ce sous-titre dit ce que montre la carte : il porte
                      l'information, il ne doit pas être un texte secondaire
                      discret (16 px, gris 700). */}
                  <p className="text-sm text-gray-500 mt-0.5 flex items-center gap-2 flex-wrap">
                    <span className="text-base font-medium text-gray-700">
                      {hasForecast ? 'Prévision à 12h30' : 'Météo actuelle'}
                    </span>
                    {weatherFreshness && (
                      <span className="text-xs text-gray-500">· {weatherFreshness}</span>
                    )}
                    {!hasForecast && (
                      <span className="px-2 py-0.5 text-xs bg-amber-100 text-amber-800 rounded-full flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        prévision pas encore disponible
                      </span>
                    )}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={refreshWeather}
                  aria-label="Rafraîchir la météo"
                  title="Rafraîchir la météo"
                  className="shrink-0 px-2 -mt-1"
                >
                  <RefreshCw className={`w-4 h-4 ${weatherLoading ? 'animate-spin' : ''}`} />
                </Button>
              </div>

              {/* L'erreur ne concerne que l'absence de données. Si une météo est
                  déjà affichée (cache, tentative précédente), un échec
                  isolé ne doit pas laisser un bandeau au-dessus d'une
                  carte valide. */}
              {weatherError && !weather && (
                <Card className="border-error/20 bg-error/5">
                  <CardContent className="p-4 flex items-center gap-3 text-error">
                    {/* weatherApi préfixe déjà « Erreur météo : » */}
                    <span role="alert">{weatherError}</span>
                    <Button variant="ghost" size="sm" onClick={refreshWeather}>
                      Réessayer
                    </Button>
                  </CardContent>
                </Card>
              )}

              {weatherLoading ? (
                <Card>
                  <CardContent className="p-6 flex items-center justify-center gap-3">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                    <span className="text-gray-500">Chargement météo...</span>
                  </CardContent>
                </Card>
              ) : weather ? (
                <WeatherCard
                  weather={runForecast ?? weather.current}
                  hours={runWindow}
                  collapsible
                />
              ) : null}
            </div>

            {/* 3. Parcours proposés — visibles sauf si « pas cette semaine ».
                Les voir motive : on découvre les tracés et les votes avant de
                s'engager. Tant que la présence n'est pas confirmée, le vote
                reste verrouillé (les compteurs restent lisibles, aucun bouton
                qui rejette un clic). */}
            {myStatus !== 'skip' && (
              <div>
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mb-1">
                  <MapPin className="w-5 h-5 text-gray-400" />
                  Parcours proposés
                </h2>
                <p className="text-sm text-gray-500 mb-3">
                  {myStatus === 'going'
                    ? 'Choisis le parcours qui te convient. Le plus plébiscité sera retenu.'
                    : 'Découvre les parcours et les votes. Dis que tu viens pour voter.'}
                </p>

                {votesError && (
                  <div role="alert" className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                    {votesError}
                  </div>
                )}

                {isTie && (
                  <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-sm flex items-start gap-2">
                    <Trophy className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Égalité</strong> entre {tieNames.join(' et ')} ({tieVotes}{' '}
                      {tieVotes > 1 ? 'voix' : 'voix'} chacun). Vous décidez au moment de partir.
                    </span>
                  </div>
                )}

                {parcoursLoading ? (
                  <Card>
                    <CardContent className="p-6 flex items-center justify-center gap-3">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                      <span className="text-gray-500">Chargement…</span>
                    </CardContent>
                  </Card>
                ) : rankedParcours.length === 0 ? (
                  <Card>
                    <CardContent className="p-6 space-y-4 text-center">
                      <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                      <h3 className="text-lg font-medium text-gray-900">Aucun parcours disponible</h3>
                      <p className="text-gray-500 mt-1">Ajoutez un parcours pour lancer les votes</p>
                      <Button variant="primary" onClick={() => navigate('/parcours')}>
                        <Plus className="w-4 h-4 mr-1" />
                        Ajouter un parcours
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <ul className="divide-y divide-gray-100">
                      {rankedParcours.map((parcours) => (
                        <ParcoursVoteRow
                          key={parcours!.id}
                          parcours={parcours!}
                          isMyChoice={myChoice === parcours!.id}
                          yesCount={tallies[parcours!.id]?.yes ?? 0}
                          isWinner={winners.includes(parcours!.id)}
                          isTied={isTie}
                          saving={savingParcoursId === parcours!.id}
                          voteLocked={!showParcours}
                          onToggle={() => void toggleChoice(parcours!.id)}
                          mapOpen={openMapId === parcours!.id}
                          onToggleMap={() =>
                            setOpenMapId((current) =>
                              current === parcours!.id ? null : parcours!.id
                            )
                          }
                        />
                      ))}
                    </ul>
                  </Card>
                )}
              </div>
            )}
          </>
        ))}
      </main>

      {declaringLastRun && lastRunTarget && (
        <DeclareRunModal
          week={lastRunTarget}
          parcours={parcoursList}
          saving={lastRun.saving}
          onDeclare={handleDeclareLastRun}
          onClose={() => setDeclaringLastRun(false)}
        />
      )}
    </div>
  )
}
