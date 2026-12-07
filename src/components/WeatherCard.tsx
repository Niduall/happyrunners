import { useId, useState } from 'react'
import { Wind, Droplets, CloudRain, ChevronDown } from 'lucide-react'
import type { WeatherData } from '../types'
import { formatWindDirection, WEATHER_TIMEZONE } from '../services/weatherApi'
import { getWeatherCodeInfo } from '../services/weatherCode'
import { Card, CardContent } from './ui/Card'

interface WeatherCardProps {
  weather: WeatherData | null
  /** Absent → pas de titre dans la carte (le titre de section suffit). */
  title?: string
  /** Heures autour du run (11h → 14h), affichées en bandeau compact */
  hours?: WeatherData[]
  /**
   * Replie les détails derrière « Détails » : la température, la condition et
   * la pluie restent visibles sur une ligne, les heures et le vent se déplient.
   * Sur l'accueil, la météo complète prenait 354 px ; la ligne suffit pour
   * décider de sa tenue, le reste est consultatif.
   */
  collapsible?: boolean
}

/** Cercle coloré + emoji, remplace les images OpenWeather */
function WeatherIcon({ weather }: { weather: WeatherData }) {
  const info = getWeatherCodeInfo(weather.weatherCode, weather.isDay !== false)

  return (
    <div
      className={`w-14 h-14 text-3xl sm:w-16 sm:h-16 sm:text-4xl ${info.bg} rounded-full flex items-center justify-center flex-shrink-0`}
      role="img"
      aria-label={info.label}
    >
      {info.emoji}
    </div>
  )
}

/** Heure murale de Paris, sans minutes : `11h`, `12h`… */
const PARIS_HOUR = new Intl.DateTimeFormat('fr-FR', {
  timeZone: WEATHER_TIMEZONE,
  hour: '2-digit',
  hourCycle: 'h23',
})

function parisHour(dt: number): string {
  const part = PARIS_HOUR.formatToParts(new Date(dt * 1000)).find((p) => p.type === 'hour')
  return `${part?.value ?? '--'}h`
}

/**
 * Une heure du bandeau : heure, emoji, température et pluie sur deux lignes.
 * Les quatre heures sont traitées à l'identique : la prévision du run est
 * déjà lue juste au-dessus, encadrer une case n'ajoutait qu'un bruit visuel.
 */
function HourCell({ hour }: { hour: WeatherData }) {
  const info = getWeatherCodeInfo(hour.weatherCode, hour.isDay !== false)
  const rainPercent = hour.pop != null ? Math.round(hour.pop * 100) : null

  return (
    <div className="flex flex-col items-center rounded-lg bg-gray-50 py-1">
      <span className="flex items-center gap-1">
        <span className="text-xs text-gray-500">{parisHour(hour.dt)}</span>
        <span role="img" aria-label={info.label} className="text-base leading-none">
          {info.emoji}
        </span>
      </span>
      <span className="flex items-baseline gap-0.5 text-xs text-gray-900 whitespace-nowrap">
        <span className="font-medium">{Math.round(hour.temperature)}°</span>
        <span className="text-blue-600">
          {rainPercent != null ? `${rainPercent}\u202F%` : '--'}
        </span>
      </span>
    </div>
  )
}

export function WeatherCard({
  weather,
  title,
  hours = [],
  collapsible = false,
}: WeatherCardProps) {
  const [open, setOpen] = useState(false)
  const detailsId = useId()

  if (!weather) return null

  const temp = Math.round(weather.temperature)
  const feelsLike = Math.round(weather.feelsLike)
  const info = getWeatherCodeInfo(weather.weatherCode, weather.isDay !== false)
  const rainPercent = weather.pop != null ? Math.round(weather.pop * 100) : null

  const hourStrip = hours.length > 0 && (
    <div className="mt-4">
      <p className="text-xs text-gray-500 mb-1.5">Autour de 12h30</p>
      <div
        className="grid grid-cols-4 gap-1.5"
        role="group"
        aria-label="Prévisions autour de 12h30"
      >
        {hours.map((hour) => (
          <HourCell key={hour.dt} hour={hour} />
        ))}
      </div>
    </div>
  )

  const stats = (
    <div className="mt-4 grid grid-cols-2 gap-3">
      <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
        <Wind className="w-5 h-5 text-gray-500" />
        <div className="min-w-0">
          <p className="text-xs text-gray-500">Vent</p>
          <p className="font-medium text-gray-900 truncate">
            {weather.windSpeed} km/h {formatWindDirection(weather.windDeg)}
          </p>
        </div>
      </div>

      {weather.windGust != null && weather.windGust > weather.windSpeed && (
        <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
          <Wind className="w-5 h-5 text-gray-400" />
          <div className="min-w-0">
            <p className="text-xs text-gray-500">Rafales</p>
            <p className="font-medium text-gray-900">{weather.windGust} km/h</p>
          </div>
        </div>
      )}

      {rainPercent != null && (
        <div className="flex items-center gap-2 p-2 bg-blue-50 rounded-lg">
          <CloudRain className="w-5 h-5 text-blue-600" />
          <div>
            <p className="text-xs text-gray-500">Pluie</p>
            <p className="font-medium text-gray-900">{rainPercent} %</p>
          </div>
        </div>
      )}

      {weather.humidity > 0 && (
        <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
          <Droplets className="w-5 h-5 text-gray-500" />
          <div>
            <p className="text-xs text-gray-500">Humidité</p>
            <p className="font-medium text-gray-900">{weather.humidity}%</p>
          </div>
        </div>
      )}
    </div>
  )

  if (collapsible) {
    return (
      <Card>
        <CardContent className="p-0">
          <div className="flex items-center gap-3 p-4">
            <WeatherIcon weather={weather} />
            <div className="min-w-0 flex-1">
              <p className="text-3xl font-bold leading-none text-primary">{temp}°C</p>
              <p className="mt-1.5 text-sm text-gray-500">
                {info.label} · ressenti {feelsLike}°C
              </p>
            </div>
            {rainPercent != null && (
              <div className="shrink-0 text-right">
                <p className="text-sm font-medium text-blue-600">{rainPercent} %</p>
                <p className="text-xs text-gray-500">pluie</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setOpen((current) => !current)}
              aria-expanded={open}
              aria-controls={detailsId}
              aria-label={open ? 'Masquer les détails météo' : 'Afficher les détails météo'}
              title="Détails météo"
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ChevronDown
                className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {open && (
            <div id={detailsId} className="px-4 pb-4">
              {hourStrip}
              {stats}
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div>
          {title && <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>}
          <div className="flex items-center gap-3">
            <WeatherIcon weather={weather} />
            <div className="min-w-0">
              <p className="text-3xl font-bold leading-none text-primary">{temp}°C</p>
              <p className="mt-1.5 text-sm text-gray-500">
                {info.label} · ressenti {feelsLike}°C
              </p>
            </div>
          </div>
        </div>

        {hourStrip}
        {stats}
      </CardContent>
    </Card>
  )
}
