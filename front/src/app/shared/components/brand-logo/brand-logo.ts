import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

export type BrandLogoVariant = 'lockup' | 'mark' | 'hero'
export type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl'

const MARK_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'size-7',
  md: 'size-9',
  lg: 'size-12',
  xl: 'size-20',
}

const WORDMARK_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'text-lg',
  md: 'text-2xl',
  lg: 'text-3xl',
  xl: 'text-5xl',
}

let nextUid = 0

@Component({
  selector: 'quizz-brand-logo',
  template: `
    <span [class]="wrapperClass()">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        focusable="false"
        [class]="markClass()"
      >
        <defs>
          <linearGradient x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse" [attr.id]="id('bg')">
            <stop offset="0%" stop-color="#6366F1" />
            <stop offset="52%" stop-color="#4F46E5" />
            <stop offset="100%" stop-color="#3730A3" />
          </linearGradient>
          <linearGradient x1="6" y1="2" x2="34" y2="28" gradientUnits="userSpaceOnUse" [attr.id]="id('shine')">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
          </linearGradient>
          <linearGradient x1="25" y1="20" x2="38" y2="42" gradientUnits="userSpaceOnUse" [attr.id]="id('bolt')">
            <stop offset="0%" stop-color="#FDE047" />
            <stop offset="55%" stop-color="#FBBF24" />
            <stop offset="100%" stop-color="#F59E0B" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="13" [attr.fill]="url('bg')" />
        <rect
          x="0.75"
          y="0.75"
          width="46.5"
          height="46.5"
          rx="12.25"
          stroke="#FFFFFF"
          stroke-opacity="0.18"
          stroke-width="1.5"
        />
        <path d="M13 0h22c7.2 0 13 5.8 13 13v4C36 11 19 16 0 28V13C0 5.8 5.8 0 13 0Z" [attr.fill]="url('shine')" />
        <circle cx="22" cy="21.5" r="10.2" stroke="#FFFFFF" stroke-width="5.6" />
        <path
          d="M30.8 20.8 24.2 31.6H30l-3.2 10.2 11.6-13.2H32l4.4-7.8h-5.6Z"
          stroke="#3F36C5"
          stroke-width="2.4"
          stroke-linejoin="round"
          paint-order="stroke"
          [attr.fill]="url('bolt')"
        />
      </svg>

      @if (variant() !== 'mark') {
        <span [class]="wordmarkClass()">
          <span [class]="queClass()">Que</span><span [class]="zapClass()">Zap</span>
        </span>
      }
    </span>
  `,
  host: { class: 'inline-flex shrink-0 items-center' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandLogo {
  readonly variant = input<BrandLogoVariant>('lockup')
  readonly size = input<BrandLogoSize>('md')
  readonly inverted = input<boolean>(false)

  private readonly uid = `qbl-${++nextUid}`

  protected readonly wrapperClass = computed(() =>
    this.variant() === 'hero'
      ? 'inline-flex flex-col items-center gap-3'
      : 'inline-flex items-center gap-2.5',
  )

  protected readonly markClass = computed(() => {
    const base = `${MARK_SIZE_CLASSES[this.size()]} block shrink-0 drop-shadow-sm`
    return this.variant() === 'hero' ? `${base} drop-shadow-md` : base
  })

  protected readonly wordmarkClass = computed(() =>
    `${WORDMARK_SIZE_CLASSES[this.size()]} font-body font-extrabold tracking-tight leading-none select-none`,
  )

  protected readonly queClass = computed(() =>
    this.inverted() ? 'text-white' : 'text-surface-900 dark:text-surface-50',
  )

  protected readonly zapClass = computed(() =>
    this.inverted() ? 'text-indigo-300' : 'text-primary-600 dark:text-primary-400',
  )

  protected id(suffix: string): string {
    return `${this.uid}-${suffix}`
  }

  protected url(suffix: string): string {
    return `url(#${this.uid}-${suffix})`
  }
}
