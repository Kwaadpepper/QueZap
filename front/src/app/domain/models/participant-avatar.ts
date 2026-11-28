export type ParticipantAvatarCategory
  = | 'pirates'
    | 'dinosaures'
    | 'animaux'
    | 'oiseaux'
    | 'jardin'
    | 'noel'

export interface ParticipantAvatarDefinition<TId extends string = string> {
  readonly id: TId
  readonly label: string
  readonly category: ParticipantAvatarCategory
  readonly imagePath: `/images/avatars/${TId}.jpg`
}

function defineAvatar<const TId extends string>(
  id: TId,
  label: string,
  category: ParticipantAvatarCategory,
): ParticipantAvatarDefinition<TId> {
  return {
    id,
    label,
    category,
    imagePath: `/images/avatars/${id}.jpg`,
  }
}

export const PARTICIPANT_AVATARS = [
  defineAvatar('pirate-homme', 'Capitaine Pirate (H)', 'pirates'),
  defineAvatar('pirate-femme', 'Capitaine Pirate (F)', 'pirates'),
  defineAvatar('dino-trex', 'T-Rex', 'dinosaures'),
  defineAvatar('dino-triceratops', 'Tricératops', 'dinosaures'),
  defineAvatar('animal-loup', 'Loup', 'animaux'),
  defineAvatar('animal-renard', 'Renard', 'animaux'),
  defineAvatar('animal-ours', 'Ours brun', 'animaux'),
  defineAvatar('animal-tigre', 'Tigre', 'animaux'),
  defineAvatar('animal-lion', 'Lion', 'animaux'),
  defineAvatar('animal-panthere', 'Panthère noire', 'animaux'),
  defineAvatar('animal-lynx', 'Lynx', 'animaux'),
  defineAvatar('animal-bison', 'Bison', 'animaux'),
  defineAvatar('animal-crocodile', 'Crocodile', 'animaux'),
  defineAvatar('animal-requin', 'Requin', 'animaux'),
  defineAvatar('animal-orque', 'Orque', 'animaux'),
  defineAvatar('animal-cameleon', 'Caméléon', 'animaux'),
  defineAvatar('oiseau-aigle', 'Aigle royal', 'oiseaux'),
  defineAvatar('oiseau-hibou', 'Hibou Grand-Duc', 'oiseaux'),
  defineAvatar('oiseau-faucon', 'Faucon pèlerin', 'oiseaux'),
  defineAvatar('oiseau-chouette', 'Chouette harfang', 'oiseaux'),
  defineAvatar('oiseau-corbeau', 'Corbeau', 'oiseaux'),
  defineAvatar('oiseau-martin-pecheur', 'Martin-pêcheur', 'oiseaux'),
  defineAvatar('oiseau-toucan', 'Toucan', 'oiseaux'),
  defineAvatar('oiseau-geai-bleu', 'Geai bleu', 'oiseaux'),
  defineAvatar('jardin-secateur', 'Sécateur', 'jardin'),
  defineAvatar('jardin-arrosoir', 'Arrosoir', 'jardin'),
  defineAvatar('jardin-brouette', 'Brouette', 'jardin'),
  defineAvatar('jardin-tondeuse', 'Tondeuse', 'jardin'),
  defineAvatar('jardin-transplantoir', 'Transplantoir', 'jardin'),
  defineAvatar('jardin-beche', 'Bêche', 'jardin'),
  defineAvatar('jardin-cisaille', 'Cisaille à haies', 'jardin'),
  defineAvatar('pere-noel', 'Père Noël', 'noel'),
] as const

export type ParticipantAvatarId = (typeof PARTICIPANT_AVATARS)[number]['id']

export type ParticipantAvatarOption = (typeof PARTICIPANT_AVATARS)[number]

export const DEFAULT_PARTICIPANT_AVATAR_ID: ParticipantAvatarId = 'pirate-homme'

export const PARTICIPANT_AVATAR_CATEGORIES: readonly {
  readonly id: 'all' | ParticipantAvatarCategory
  readonly label: string
}[] = [
  { id: 'all', label: 'Tous' },
  { id: 'pirates', label: 'Pirates' },
  { id: 'dinosaures', label: 'Dinos' },
  { id: 'animaux', label: 'Animaux' },
  { id: 'oiseaux', label: 'Oiseaux' },
  { id: 'jardin', label: 'Jardin' },
  { id: 'noel', label: 'Noël' },
]

const AVATAR_BY_ID = new Map<string, ParticipantAvatarOption>(
  PARTICIPANT_AVATARS.map(avatar => [avatar.id, avatar]),
)

export function isValidParticipantAvatarId(value: string | null | undefined): value is ParticipantAvatarId {
  if (!value) {
    return false
  }
  return AVATAR_BY_ID.has(value.trim().toLowerCase())
}

export function normalizeParticipantAvatarId(value: string | null | undefined): ParticipantAvatarId | undefined {
  if (!value) {
    return undefined
  }
  const found = AVATAR_BY_ID.get(value.trim().toLowerCase())
  return found?.id
}

export function resolveParticipantAvatar(value: string | null | undefined): ParticipantAvatarOption | undefined {
  if (!value) {
    return undefined
  }
  return AVATAR_BY_ID.get(value.trim().toLowerCase())
}
