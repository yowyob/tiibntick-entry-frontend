import { notFound } from 'next/navigation'

/** Toute adresse inconnue sous /fr ou /en affiche la page introuvable traduite. */
export default function UnknownRoute() {
  notFound()
}
