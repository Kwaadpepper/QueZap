import { UUID } from '../types'

import { ParticipantAvatarId } from './participant-avatar'

export type ParticipantId = UUID & {
  readonly __type: 'Participant'
}

export type Score = number & {
  readonly __type: 'Score'
}

export interface Participant {
  readonly id: ParticipantId
  readonly nickname: string
  readonly avatarId?: ParticipantAvatarId | null
  readonly score: Score
}
