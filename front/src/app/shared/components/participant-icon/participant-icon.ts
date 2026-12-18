import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

import { resolveParticipantAvatar } from '@quezap/domain/models'
import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

const FALLBACK_GRADIENTS = [
  'from-rose-500 to-red-600',
  'from-blue-500 to-indigo-600',
  'from-amber-400 to-orange-500',
  'from-emerald-400 to-green-600',
  'from-purple-500 to-indigo-600',
  'from-pink-500 to-rose-600',
  'from-cyan-400 to-blue-600',
]

@Component({
  selector: 'quizz-participant-icon',
  imports: [UiIcon],
  templateUrl: './participant-icon.html',
  styleUrl: './participant-icon.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantIcon {
  readonly avatarId = input<string | null | undefined>(null)
  readonly nickname = input<string>('')
  readonly leafColor = input<string | undefined>(undefined)
  readonly backgroundColor = input<string | undefined>(undefined)

  protected readonly resolvedAvatar = computed(() => resolveParticipantAvatar(this.avatarId()))

  protected readonly useLeafFallback = computed(() =>
    !this.resolvedAvatar() && (this.leafColor() !== undefined || this.backgroundColor() !== undefined),
  )

  protected readonly initials = computed(() => {
    const clean = this.nickname().trim()
    if (!clean) {
      return ''
    }
    return clean.slice(0, 2).toUpperCase()
  })

  protected readonly fallbackGradientClass = computed(() => {
    const clean = this.nickname().trim() || '?'
    let hash = 0
    for (let i = 0; i < clean.length; i++) {
      hash = clean.charCodeAt(i) + ((hash << 5) - hash)
    }
    const index = Math.abs(hash) % FALLBACK_GRADIENTS.length
    return FALLBACK_GRADIENTS[index]
  })
}
