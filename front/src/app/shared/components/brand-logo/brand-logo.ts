import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

import { BRAND_LOGO_PATHS } from './brand-logo.paths'

export type BrandLogoVariant = 'lockup' | 'mark' | 'hero'
export type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl'

const MARK_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'size-7',
  md: 'size-9',
  lg: 'size-12',
  xl: 'size-20',
}

const WORDMARK_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'h-5 w-auto',
  md: 'h-7 w-auto',
  lg: 'h-9 w-auto',
  xl: 'h-12 sm:h-14 w-auto',
}

let nextUid = 0

@Component({
  selector: 'quizz-brand-logo',
  template: `
    <span [class]="wrapperClass()">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        focusable="false"
        [class]="markClass()"
      >
        <defs>
          <linearGradient x1="20" y1="8" x2="44" y2="34" gradientUnits="userSpaceOnUse" [attr.id]="id('amber')">
            <stop offset="0%" stop-color="#FCD34D" />
            <stop offset="50%" stop-color="#F0A61E" />
            <stop offset="100%" stop-color="#DF8E12" />
          </linearGradient>
          <linearGradient x1="8" y1="22" x2="32" y2="48" gradientUnits="userSpaceOnUse" [attr.id]="id('leaf-l')">
            <stop offset="0%" stop-color="#36A456" />
            <stop offset="100%" stop-color="#288546" />
          </linearGradient>
          <linearGradient x1="56" y1="22" x2="32" y2="48" gradientUnits="userSpaceOnUse" [attr.id]="id('leaf-r')">
            <stop offset="0%" stop-color="#26854E" />
            <stop offset="100%" stop-color="#1B663C" />
          </linearGradient>
        </defs>
        <path fill="#217546" [attr.d]="paths.stem" />
        <path fill-rule="evenodd" [attr.d]="paths.rightLeaf" [attr.fill]="url('leaf-r')" />
        <path fill-rule="evenodd" [attr.d]="paths.leftLeaf" [attr.fill]="url('leaf-l')" />
        <path [attr.d]="paths.leftRoot" [attr.fill]="url('leaf-l')" />
        <path [attr.d]="paths.rightRoot" [attr.fill]="url('leaf-r')" />
        <path fill="#E8A123" [attr.d]="paths.sunRay" />
        <path [attr.d]="paths.bubble" [attr.fill]="url('amber')" />
        <path fill="#F8F0DC" [attr.d]="paths.questionHook" />
        <path fill="#FAF2DE" [attr.d]="paths.questionDot" />
      </svg>

      @if (variant() !== 'mark') {
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 216 56"
          fill="none"
          aria-hidden="true"
          focusable="false"
          [class]="wordmarkClass()"
        >
          <defs>
            <linearGradient x1="0" y1="4" x2="0" y2="54" gradientUnits="userSpaceOnUse" [attr.id]="id('wm')">
              <stop offset="0%" [attr.stop-color]="wordmarkTopStop()" />
              <stop offset="55%" [attr.stop-color]="wordmarkMidStop()" />
              <stop offset="100%" [attr.stop-color]="wordmarkBottomStop()" />
            </linearGradient>
          </defs>
          <path
            stroke="#6B4408"
            stroke-width="0.9"
            stroke-linejoin="round"
            [attr.d]="paths.wordmark"
            [attr.fill]="url('wm')"
            [attr.stroke-opacity]="wordmarkStrokeOpacity()"
          />
        </svg>
        <span class="sr-only">QUEZAP</span>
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

  protected readonly paths = BRAND_LOGO_PATHS
  private readonly uid = `qbl-${++nextUid}`

  protected readonly wrapperClass = computed(() =>
    this.variant() === 'hero'
      ? 'inline-flex flex-col items-center gap-3'
      : 'inline-flex items-center gap-2',
  )

  protected readonly markClass = computed(() => {
    const base = `${MARK_SIZE_CLASSES[this.size()]} block shrink-0 drop-shadow-xs`
    return this.variant() === 'hero' ? `${base} drop-shadow-md` : base
  })

  protected readonly wordmarkClass = computed(() => {
    const base = `${WORDMARK_SIZE_CLASSES[this.size()]} block shrink-0 select-none`
    return this.inverted() ? `${base} drop-shadow-sm` : base
  })

  protected readonly wordmarkTopStop = computed(() =>
    this.inverted() ? '#FDE68A' : '#FBBF24',
  )

  protected readonly wordmarkMidStop = computed(() =>
    this.inverted() ? '#FBBF24' : '#F0A61E',
  )

  protected readonly wordmarkBottomStop = computed(() =>
    this.inverted() ? '#F59E0B' : '#D9860D',
  )

  protected readonly wordmarkStrokeOpacity = computed(() =>
    this.inverted() ? '0.25' : '0.45',
  )

  protected id(suffix: string): string {
    return `${this.uid}-${suffix}`
  }

  protected url(suffix: string): string {
    return `url(#${this.uid}-${suffix})`
  }
}
