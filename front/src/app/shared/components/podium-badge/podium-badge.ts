import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

export type PodiumBadgeVariant
  = | 'crown'
    | 'gold'
    | 'silver'
    | 'bronze'
    | 'trophy-crest'
    | 'celebration'
    | 'look-board'
    | 'pause-stage'

export type PodiumBadgeSize = 'sm' | 'md' | 'lg' | 'xl'

const SIZE_CLASSES: Record<PodiumBadgeSize, string> = {
  sm: 'size-10',
  md: 'size-16',
  lg: 'size-24',
  xl: 'size-32',
}

let nextUid = 0

@Component({
  selector: 'quizz-podium-badge',
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      focusable="false"
      [class]="svgClass()"
    >
      <defs>
        <linearGradient x1="12" y1="10" x2="68" y2="70" gradientUnits="userSpaceOnUse" [attr.id]="id('gold')">
          <stop offset="0%" stop-color="#FEF08A" />
          <stop offset="32%" stop-color="#FACC15" />
          <stop offset="70%" stop-color="#F59E0B" />
          <stop offset="100%" stop-color="#B45309" />
        </linearGradient>
        <linearGradient x1="18" y1="14" x2="62" y2="66" gradientUnits="userSpaceOnUse" [attr.id]="id('gold-inner')">
          <stop offset="0%" stop-color="#F59E0B" />
          <stop offset="55%" stop-color="#FDE047" />
          <stop offset="100%" stop-color="#D97706" />
        </linearGradient>
        <linearGradient x1="12" y1="10" x2="68" y2="70" gradientUnits="userSpaceOnUse" [attr.id]="id('silver')">
          <stop offset="0%" stop-color="#F8FAFC" />
          <stop offset="36%" stop-color="#CBD5E1" />
          <stop offset="72%" stop-color="#94A3B8" />
          <stop offset="100%" stop-color="#475569" />
        </linearGradient>
        <linearGradient x1="18" y1="14" x2="62" y2="66" gradientUnits="userSpaceOnUse" [attr.id]="id('silver-inner')">
          <stop offset="0%" stop-color="#64748B" />
          <stop offset="55%" stop-color="#E2E8F0" />
          <stop offset="100%" stop-color="#475569" />
        </linearGradient>
        <linearGradient x1="12" y1="10" x2="68" y2="70" gradientUnits="userSpaceOnUse" [attr.id]="id('bronze')">
          <stop offset="0%" stop-color="#FDBA74" />
          <stop offset="34%" stop-color="#EA580C" />
          <stop offset="70%" stop-color="#C2410C" />
          <stop offset="100%" stop-color="#7C2D12" />
        </linearGradient>
        <linearGradient x1="18" y1="14" x2="62" y2="66" gradientUnits="userSpaceOnUse" [attr.id]="id('bronze-inner')">
          <stop offset="0%" stop-color="#9A3412" />
          <stop offset="55%" stop-color="#FB923C" />
          <stop offset="100%" stop-color="#7C2D12" />
        </linearGradient>
        <linearGradient x1="10" y1="8" x2="70" y2="72" gradientUnits="userSpaceOnUse" [attr.id]="id('indigo')">
          <stop offset="0%" stop-color="#6366F1" />
          <stop offset="55%" stop-color="#4F46E5" />
          <stop offset="100%" stop-color="#312E81" />
        </linearGradient>
        <linearGradient x1="16" y1="8" x2="64" y2="56" gradientUnits="userSpaceOnUse" [attr.id]="id('ruby')">
          <stop offset="0%" stop-color="#FB7185" />
          <stop offset="55%" stop-color="#E11D48" />
          <stop offset="100%" stop-color="#9F1239" />
        </linearGradient>
        <radialGradient cx="50%" cy="46%" r="50%" [attr.id]="id('glow')">
          <stop offset="0%" stop-color="#FDE047" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#F59E0B" stop-opacity="0" />
        </radialGradient>
        <linearGradient x1="18" y1="18" x2="54" y2="54" gradientUnits="userSpaceOnUse" [attr.id]="id('shine')">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
        </linearGradient>
      </defs>

      @switch (variant()) {
        @case ('crown') {
          <circle cx="40" cy="40" r="34" [attr.fill]="url('glow')" />
          <path
            d="M14 54 9 25l17 13 14-21 14 21 17-13-5 29H14Z"
            stroke="#92400E"
            stroke-width="2"
            stroke-linejoin="round"
            [attr.fill]="url('gold')"
          />
          <path
            d="M14 54 40 17l26 37H14Z"
            opacity="0.35"
            [attr.fill]="url('shine')"
          />
          <rect
            x="13"
            y="53"
            width="54"
            height="10"
            rx="4"
            stroke="#92400E"
            stroke-width="2"
            [attr.fill]="url('gold-inner')"
          />
          <rect x="16" y="55.5" width="48" height="2.4" rx="1.2" fill="#FEF9C3" opacity="0.65" />
          <circle cx="9" cy="24" r="4" stroke="#92400E" stroke-width="1.5" [attr.fill]="url('gold')" />
          <circle cx="40" cy="15.5" r="4.8" stroke="#92400E" stroke-width="1.6" [attr.fill]="url('gold')" />
          <circle cx="71" cy="24" r="4" stroke="#92400E" stroke-width="1.5" [attr.fill]="url('gold')" />
          <path d="M40 33 45.5 41 40 49 34.5 41 40 33Z" stroke="#FFFFFF" stroke-width="1.2" [attr.fill]="url('ruby')" />
          <circle cx="26" cy="43" r="3.2" stroke="#FFFFFF" stroke-width="1.1" [attr.fill]="url('indigo')" />
          <circle cx="54" cy="43" r="3.2" stroke="#FFFFFF" stroke-width="1.1" [attr.fill]="url('indigo')" />
          <path d="M22 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z" fill="#FEF08A" />
          <path d="M60 12l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" fill="#FDE047" />
        }
        @case ('gold') {
          <path d="M26 8h11l5 22H31L26 8Z" [attr.fill]="url('indigo')" />
          <path d="M54 8H43l-5 22h11L54 8Z" [attr.fill]="url('ruby')" />
          <path d="M30 8h4l4 20h-4L30 8Z" fill="#FFFFFF" opacity="0.22" />
          <path d="M50 8h-4l-4 20h4L50 8Z" fill="#FFFFFF" opacity="0.22" />
          <rect
            x="28"
            y="25"
            width="24"
            height="6"
            rx="3"
            stroke="#92400E"
            stroke-width="1.4"
            [attr.fill]="url('gold')"
          />
          <circle cx="40" cy="49" r="24" stroke="#92400E" stroke-width="2" [attr.fill]="url('gold')" />
          <circle cx="40" cy="49" r="18.5" stroke="#FEF9C3" stroke-width="1.4" [attr.fill]="url('gold-inner')" />
          <path d="M22 44a19 19 0 0 1 32-10L24 58a19 19 0 0 1-2-14Z" [attr.fill]="url('shine')" />
          <text
            x="40"
            y="57.5"
            text-anchor="middle"
            font-family="Lexend, system-ui, sans-serif"
            font-size="25"
            font-weight="800"
            fill="#78350F"
          >1</text>
          <text
            x="40"
            y="56.5"
            text-anchor="middle"
            font-family="Lexend, system-ui, sans-serif"
            font-size="25"
            font-weight="800"
            fill="#FFFFFF"
          >1</text>
        }
        @case ('silver') {
          <path d="M26 8h11l5 22H31L26 8Z" [attr.fill]="url('indigo')" />
          <path d="M54 8H43l-5 22h11L54 8Z" fill="#334155" />
          <path d="M30 8h4l4 20h-4L30 8Z" fill="#FFFFFF" opacity="0.22" />
          <rect
            x="28"
            y="25"
            width="24"
            height="6"
            rx="3"
            stroke="#475569"
            stroke-width="1.4"
            [attr.fill]="url('silver')"
          />
          <circle cx="40" cy="49" r="24" stroke="#475569" stroke-width="2" [attr.fill]="url('silver')" />
          <circle cx="40" cy="49" r="18.5" stroke="#F8FAFC" stroke-width="1.4" [attr.fill]="url('silver-inner')" />
          <path d="M22 44a19 19 0 0 1 32-10L24 58a19 19 0 0 1-2-14Z" [attr.fill]="url('shine')" />
          <text
            x="40"
            y="57.5"
            text-anchor="middle"
            font-family="Lexend, system-ui, sans-serif"
            font-size="25"
            font-weight="800"
            fill="#1E293B"
          >2</text>
          <text
            x="40"
            y="56.5"
            text-anchor="middle"
            font-family="Lexend, system-ui, sans-serif"
            font-size="25"
            font-weight="800"
            fill="#FFFFFF"
          >2</text>
        }
        @case ('bronze') {
          <path d="M26 8h11l5 22H31L26 8Z" [attr.fill]="url('ruby')" />
          <path d="M54 8H43l-5 22h11L54 8Z" fill="#7C2D12" />
          <path d="M30 8h4l4 20h-4L30 8Z" fill="#FFFFFF" opacity="0.22" />
          <rect
            x="28"
            y="25"
            width="24"
            height="6"
            rx="3"
            stroke="#7C2D12"
            stroke-width="1.4"
            [attr.fill]="url('bronze')"
          />
          <circle cx="40" cy="49" r="24" stroke="#7C2D12" stroke-width="2" [attr.fill]="url('bronze')" />
          <circle cx="40" cy="49" r="18.5" stroke="#FFEDD5" stroke-width="1.4" [attr.fill]="url('bronze-inner')" />
          <path d="M22 44a19 19 0 0 1 32-10L24 58a19 19 0 0 1-2-14Z" [attr.fill]="url('shine')" />
          <text
            x="40"
            y="57.5"
            text-anchor="middle"
            font-family="Lexend, system-ui, sans-serif"
            font-size="25"
            font-weight="800"
            fill="#431407"
          >3</text>
          <text
            x="40"
            y="56.5"
            text-anchor="middle"
            font-family="Lexend, system-ui, sans-serif"
            font-size="25"
            font-weight="800"
            fill="#FFFFFF"
          >3</text>
        }
        @case ('trophy-crest') {
          <circle cx="40" cy="36" r="35" [attr.fill]="url('glow')" />
          <path
            d="M23 20h-7a3 3 0 0 0-3 3.4c.7 6.8 4.6 11.4 10.6 12"
            stroke="#D97706"
            stroke-width="4"
            stroke-linecap="round"
          />
          <path
            d="M57 20h7a3 3 0 0 1 3 3.4c-.7 6.8-4.6 11.4-10.6 12"
            stroke="#D97706"
            stroke-width="4"
            stroke-linecap="round"
          />
          <path
            d="M22 14h36v15c0 10.5-8.1 19-18 19s-18-8.5-18-19V14Z"
            stroke="#92400E"
            stroke-width="2"
            [attr.fill]="url('gold')"
          />
          <path d="M25 17h12v13c0 7 3.5 13 3.5 15-8.5-1.2-15.5-8.2-15.5-16V17Z" [attr.fill]="url('shine')" />
          <path
            d="m40 22 2.4 4.8 5.3.8-3.8 3.7.9 5.3L40 34.1l-4.8 2.5.9-5.3-3.8-3.7 5.3-.8L40 22Z"
            fill="#FFFFFF"
            fill-opacity="0.92"
          />
          <rect
            x="35"
            y="48"
            width="10"
            height="10"
            rx="1.5"
            stroke="#92400E"
            stroke-width="1.6"
            [attr.fill]="url('gold')"
          />
          <rect
            x="24"
            y="57"
            width="32"
            height="12"
            rx="3.5"
            stroke="#4F46E5"
            stroke-width="1.6"
            [attr.fill]="url('indigo')"
          />
          <rect x="31" y="61" width="18" height="4" rx="1.5" [attr.fill]="url('gold')" />
          <path d="M12 10l1.4 3.6L17 15l-3.6 1.4L12 20l-1.4-3.6L7 15l3.6-1.4L12 10Z" fill="#6366F1" />
          <path d="M68 8l1.2 2.8L72 12l-2.8 1.2L68 16l-1.2-2.8L64 12l2.8-1.2L68 8Z" fill="#F43F5E" />
          <circle cx="15" cy="48" r="2.6" fill="#10B981" />
          <rect x="64" y="45" width="5" height="5" rx="1.2" transform="rotate(24 66.5 47.5)" fill="#FBBF24" />
        }
        @case ('celebration') {
          <circle cx="40" cy="40" r="35" [attr.fill]="url('glow')" />
          <circle cx="40" cy="40" r="24" stroke="#A5B4FC" stroke-width="2" [attr.fill]="url('indigo')" />
          <circle cx="40" cy="40" r="19" fill="#FFFFFF" fill-opacity="0.12" />
          <path
            d="m40 23 4.6 9.8 10.8 1.4-7.9 7.5 2 10.7L40 47.1l-9.5 5.3 2-10.7-7.9-7.5 10.8-1.4L40 23Z"
            stroke="#92400E"
            stroke-width="1.6"
            stroke-linejoin="round"
            [attr.fill]="url('gold')"
          />
          <path d="M14 14l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5 1.5-4Z" fill="#F59E0B" />
          <path d="M67 16l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1 1.1-2.9Z" fill="#F43F5E" />
          <circle cx="67" cy="59" r="3.2" fill="#10B981" />
          <rect x="11" y="55" width="6" height="6" rx="1.5" transform="rotate(22 14 58)" fill="#6366F1" />
          <circle cx="40" cy="8" r="2.5" fill="#FBBF24" />
        }
        @case ('look-board') {
          <circle cx="40" cy="40" r="34" [attr.fill]="url('glow')" />
          <rect
            x="10"
            y="16"
            width="60"
            height="39"
            rx="7"
            stroke="#4F46E5"
            stroke-width="2"
            [attr.fill]="url('indigo')"
          />
          <rect x="15" y="21" width="50" height="29" rx="4" fill="#0F172A" />
          <path d="M26 35.5S31.5 27.5 40 27.5s14 8 14 8-5.5 8-14 8-14-8-14-8Z" fill="#6366F1" fill-opacity="0.32" />
          <path
            d="M26 35.5S31.5 27.5 40 27.5s14 8 14 8-5.5 8-14 8-14-8-14-8Z"
            stroke="#FDE047"
            stroke-width="2.2"
            stroke-linejoin="round"
          />
          <circle cx="40" cy="35.5" r="4.5" [attr.fill]="url('gold')" />
          <circle cx="41.4" cy="34.1" r="1.4" fill="#FFFFFF" />
          <path d="M32 55h16l3 9H29l3-9Z" fill="#475569" />
          <rect x="23" y="63" width="34" height="4.5" rx="2.25" fill="#334155" />
          <path d="M22 10l-3-4M40 9V4M58 10l3-4" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round" />
        }
        @case ('pause-stage') {
          <circle cx="40" cy="40" r="34" [attr.fill]="url('glow')" />
          <circle cx="40" cy="40" r="27" stroke-width="3" [attr.stroke]="url('gold')" [attr.fill]="url('indigo')" />
          <circle cx="40" cy="40" r="22" fill="#FFFFFF" fill-opacity="0.08" />
          <path d="M19 36a22 22 0 0 1 38-11L22 51a22 22 0 0 1-3-15Z" [attr.fill]="url('shine')" />
          <rect x="29" y="26" width="8.5" height="28" rx="3.5" [attr.fill]="url('gold')" />
          <rect x="42.5" y="26" width="8.5" height="28" rx="3.5" [attr.fill]="url('gold')" />
        }
      }
    </svg>
  `,
  host: { class: 'inline-flex shrink-0 items-center justify-center' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PodiumBadge {
  readonly variant = input.required<PodiumBadgeVariant>()
  readonly size = input<PodiumBadgeSize>('md')

  private readonly uid = `qpb-${++nextUid}`

  protected readonly svgClass = computed(() => `${SIZE_CLASSES[this.size()]} block shrink-0`)

  protected id(suffix: string): string {
    return `${this.uid}-${suffix}`
  }

  protected url(suffix: string): string {
    return `url(#${this.uid}-${suffix})`
  }
}
