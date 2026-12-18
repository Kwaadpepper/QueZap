import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

export type UiIconName
  = | 'zap'
    | 'graduation-cap'
    | 'hand-wave'
    | 'clipboard-list'
    | 'gamepad'
    | 'rocket'
    | 'palette'
    | 'trophy'
    | 'timer'
    | 'hourglass'
    | 'pause-circle'
    | 'pencil-spark'
    | 'sparkles'
    | 'flame'
    | 'bar-chart'
    | 'users'
    | 'dice'
    | 'lock'
    | 'check-circle'
    | 'x-circle'
    | 'x-mark'
    | 'alert-triangle'
    | 'info-circle'
    | 'ban'
    | 'eye'
    | 'star'
    | 'fast-forward'
    | 'party'
    | 'drum'
    | 'handshake'
    | 'award'
    | 'layers'

export type UiIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl'

const SIZE_CLASSES: Record<UiIconSize, string> = {
  'xs': 'size-3.5',
  'sm': 'size-4',
  'md': 'size-5',
  'lg': 'size-6',
  'xl': 'size-8',
  '2xl': 'size-10',
  '3xl': 'size-14',
}

@Component({
  selector: 'quizz-ui-icon',
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.85"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
      [class]="svgClass()"
    >
      @switch (name()) {
        @case ('zap') {
          <path
            d="M13 2.5 4.8 13.4a.6.6 0 0 0 .48.96H11l-1.2 7.14
              a.6.6 0 0 0 1.07.46L19.2 10.6a.6.6 0 0 0-.48-.96H13l1.07-6.64"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path
            d="M13 2.5 4.8 13.4a.6.6 0 0 0 .48.96H11l-1.2 7.14
              a.6.6 0 0 0 1.07.46L19.2 10.6a.6.6 0 0 0-.48-.96H13l1.07-6.64"
          />
        }
        @case ('graduation-cap') {
          <path
            d="M2.5 9.5 12 4.8l9.5 4.7L12 14.2 2.5 9.5Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M6.2 11.4v5.1c0 1.8 2.6 3.3 5.8 3.3s5.8-1.5 5.8-3.3v-5.1" />
          <path d="M21.5 9.5v5.6" />
          <circle cx="21.5" cy="16.2" r="1" fill="currentColor" stroke="none" />
        }
        @case ('hand-wave') {
          <path
            d="M7.5 11.2V6.3a1.4 1.4 0 0 1 2.8 0v4.1m0-3.1V4.4a1.4 1.4 0 0 1 2.8 0v6m0-4.6V5.1a1.4 1.4 0 0 1 2.8 0v5.7"
          />
          <path
            d="M15.9 7.8a1.4 1.4 0 0 1 2.8 0v6.4a6.4 6.4 0 0 1-11.2 4.2l-3.3-3.7a1.5 1.5 0 0 1 2.2-2l1.1 1.1V11.2"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M3.5 6.8a5.8 5.8 0 0 1 1.8-2.6" />
          <path d="M19.8 3.8a6 6 0 0 1 1.7 2.8" />
        }
        @case ('clipboard-list') {
          <rect
            x="5"
            y="4.5"
            width="14"
            height="16.5"
            rx="2.4"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <rect x="8.6" y="2.6" width="6.8" height="3.6" rx="1.2" />
          <path d="M9 10.5h6M9 14h6M9 17.5h3.8" />
        }
        @case ('gamepad') {
          <path
            d="M7.2 7.5h9.6a4.8 4.8 0 0 1 4.6 6.2l-.7 2.7a2.6 2.6 0 0 1-4.5 1l-1.7-1.9H9.5l-1.7 1.9a2.6 2.6 0 0 1-4.5-1"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path
            d="M7.2 7.5h9.6a4.8 4.8 0 0 1 4.6 6.2l-.7 2.7a2.6 2.6 0 0 1-4.5 1
              l-1.7-1.9H9.5l-1.7 1.9a2.6 2.6 0 0 1-4.5-1l-.7-2.7a4.8 4.8 0 0 1 4.6-6.2Z"
          />
          <path d="M8.5 10.8v3.4M6.8 12.5h3.4" />
          <circle cx="15.2" cy="11.5" r="0.85" fill="currentColor" stroke="none" />
          <circle cx="17.3" cy="13.5" r="0.85" fill="currentColor" stroke="none" />
        }
        @case ('rocket') {
          <path
            d="M12 2.8c3.6 2.3 5.5 6 5.5 10.2v2.4H6.5V13c0-4.2 1.9-7.9 5.5-10.2Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M6.5 12.8 4 15.6l2.5 1.1M17.5 12.8l2.5 2.8-2.5 1.1" />
          <circle cx="12" cy="9.6" r="1.8" />
          <path d="M9.6 18.2c.6 1.5 1.4 2.5 2.4 3.2 1-.7 1.8-1.7 2.4-3.2" />
        }
        @case ('palette') {
          <path
            d="M12 3a9 9 0 0 0 0 18h1.2a2.2 2.2 0 0 0 1.6-3.7
              a1.8 1.8 0 0 1 1.3-3h2.1A2.8 2.8 0 0 0 21 11.5C21 6.8 17 3 12 3Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <circle cx="7.8" cy="11.6" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="10.8" cy="7.9" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="15.1" cy="8.2" r="1.15" fill="currentColor" stroke="none" />
        }
        @case ('trophy') {
          <path
            d="M7 4h10v4.8a5 5 0 0 1-10 0V4Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M7 6H4.6a1.8 1.8 0 0 0-1.6 2c.3 2 1.8 3.3 4 3.5" />
          <path d="M17 6h2.4a1.8 1.8 0 0 1 1.6 2c-.3 2-1.8 3.3-4 3.5" />
          <path d="M12 13.8v4M8.5 20.4h7M9.6 17.8h4.8l.8 2.6H8.8l.8-2.6Z" />
        }
        @case ('timer') {
          <circle cx="12" cy="13.5" r="7.5" fill="currentColor" fill-opacity="0.16" />
          <path d="M9.5 3h5M12 3v3M18.2 7.2l1.6-1.6" />
          <path d="M12 13.5V9.6M12 13.5l2.8 1.8" />
        }
        @case ('hourglass') {
          <path d="M6.5 3.5h11M6.5 20.5h11" />
          <path
            d="M8 3.5v3.3a4 4 0 0 0 1.4 3L12 12l2.6-2.2A4 4 0 0 0 16 6.8V3.5"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path
            d="M8 20.5v-3.3a4 4 0 0 1 1.4-3L12 12l2.6 2.2a4 4 0 0 1 1.4 3v3.3"
            fill="currentColor"
            fill-opacity="0.16"
          />
        }
        @case ('pause-circle') {
          <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.16" />
          <path d="M9.8 8.8v6.4M14.2 8.8v6.4" />
        }
        @case ('pencil-spark') {
          <path
            d="M4.2 19.8 5 15.6 14.8 5.8a2.1 2.1 0 0 1 3 3L8 18.6l-3.8 1.2Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M13.2 7.4l3 3" />
          <path d="M5.6 4.2v2.6M4.3 5.5h2.6" />
          <path d="M19.5 15.5v2.4M18.3 16.7h2.4" />
        }
        @case ('sparkles') {
          <path
            d="M12 3.2c.5 3.6 2.3 5.4 5.8 5.8-3.5.5-5.3 2.3-5.8 5.8-.5-3.5-2.3-5.3-5.8-5.8 3.5-.4 5.3-2.2 5.8-5.8Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M18.5 14.5c.3 1.9 1.2 2.8 3 3-1.8.3-2.7 1.2-3 3-.3-1.8-1.2-2.7-3-3 1.8-.2 2.7-1.1 3-3Z" />
          <path d="M5.5 15.2v2.8M4.1 16.6h2.8" />
        }
        @case ('flame') {
          <path
            d="M12.3 2.8c.5 2.7 2.2 4.3 3.9 6.2a7 7 0 1 1-10.7 1.4
              c.5-.9 1.2-1.8 2.1-2.6-.1 1.6.7 2.5 1.7 2.8-.6-2.9.9-5.9 3-7.8Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path
            d="M12 20.5a3.1 3.1 0 0 0 3.1-3c0-1.5-.9-2.7-2.2-3.7-.2 1.2-.8 1.9-1.5 2.2
              -.3-.6-.6-1-.8-1.4-.9.8-1.7 1.8-1.7 3a3.1 3.1 0 0 0 3.1 2.9Z"
          />
        }
        @case ('bar-chart') {
          <path d="M3.5 19.5h17" />
          <rect x="5.2" y="12" width="3.2" height="7.5" rx="0.9" fill="currentColor" fill-opacity="0.16" />
          <rect x="10.4" y="6.5" width="3.2" height="13" rx="0.9" fill="currentColor" fill-opacity="0.16" />
          <rect x="15.6" y="10" width="3.2" height="9.5" rx="0.9" fill="currentColor" fill-opacity="0.16" />
        }
        @case ('users') {
          <circle cx="9.2" cy="8.4" r="3.2" fill="currentColor" fill-opacity="0.16" />
          <path
            d="M3.6 19.2c0-2.9 2.5-5 5.6-5s5.6 2.1 5.6 5"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M16.2 6.2a2.8 2.8 0 0 1 0 5.4" />
          <path d="M17.2 14.5c2 .6 3.4 2.2 3.4 4.7" />
        }
        @case ('dice') {
          <rect
            x="4"
            y="4"
            width="16"
            height="16"
            rx="3.2"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <circle cx="8.6" cy="8.6" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="15.4" cy="8.6" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="8.6" cy="15.4" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="15.4" cy="15.4" r="1.15" fill="currentColor" stroke="none" />
        }
        @case ('lock') {
          <rect
            x="5.2"
            y="10.8"
            width="13.6"
            height="9.6"
            rx="2.3"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M8.3 10.8V7.9a3.7 3.7 0 0 1 7.4 0v2.9" />
          <circle cx="12" cy="15.4" r="1.1" fill="currentColor" stroke="none" />
        }
        @case ('check-circle') {
          <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.16" />
          <path d="m8.2 12.2 2.6 2.6 5.2-5.4" />
        }
        @case ('x-circle') {
          <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.16" />
          <path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6" />
        }
        @case ('x-mark') {
          <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
        }
        @case ('alert-triangle') {
          <path
            d="M10.4 4.2 3.2 17a1.8 1.8 0 0 0 1.6 2.7h14.4a1.8 1.8 0 0 0 1.6-2.7L13.6 4.2a1.8 1.8 0 0 0-3.2 0Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M12 9.3v4.2" />
          <circle cx="12" cy="16.4" r="0.95" fill="currentColor" stroke="none" />
        }
        @case ('info-circle') {
          <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.16" />
          <path d="M12 11.2v5" />
          <circle cx="12" cy="7.9" r="0.95" fill="currentColor" stroke="none" />
        }
        @case ('ban') {
          <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.16" />
          <path d="m5.8 5.8 12.4 12.4" />
        }
        @case ('eye') {
          <path
            d="M2.6 12S6.3 5.8 12 5.8 21.4 12 21.4 12 17.7 18.2 12 18.2 2.6 12 2.6 12Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <circle cx="12" cy="12" r="2.9" />
        }
        @case ('star') {
          <path
            d="m12 3.3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.3Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
        }
        @case ('fast-forward') {
          <path d="m4.2 7 7 5-7 5V7Z" fill="currentColor" fill-opacity="0.16" />
          <path d="m12.8 7 7 5-7 5V7Z" fill="currentColor" fill-opacity="0.16" />
        }
        @case ('party') {
          <path
            d="M4.2 19.8 8.3 8.5l7.2 7.2-11.3 4.1Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M12.8 4.2c1.1 1.4.8 3-.2 4" />
          <path d="M19.8 10.6c-1.5-.8-2.9-.4-3.8.6" />
          <path d="M17.2 5.8 19 4" />
          <circle cx="15" cy="3.6" r="0.85" fill="currentColor" stroke="none" />
          <circle cx="20.4" cy="14" r="0.85" fill="currentColor" stroke="none" />
          <circle cx="5.2" cy="6.4" r="0.85" fill="currentColor" stroke="none" />
        }
        @case ('drum') {
          <ellipse cx="12" cy="9.2" rx="7.6" ry="3.2" fill="currentColor" fill-opacity="0.16" />
          <path d="M4.4 9.2v6.6c0 1.8 3.4 3.2 7.6 3.2s7.6-1.4 7.6-3.2V9.2" />
          <path d="M7.6 12v6.2M12 12.4v6.6M16.4 12v6.2" />
          <path d="m6.2 3.8 5.2 4.6M17.8 3.8l-5.2 4.6" />
        }
        @case ('handshake') {
          <path
            d="M3.2 11.2 6.8 7.6h3.8L12 9l1.4-1.4h3.8l3.6 3.6-2.8 2.8-5.2 5.1a1.5 1.5 0 0 1-2.1 0L3.2 11.2Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="M9.6 12.4 12 10l2.4 2.4" />
          <path d="m11.2 16 1.8-1.8M13.2 18l1.8-1.8" />
        }
        @case ('award') {
          <circle cx="12" cy="9.2" r="5.6" fill="currentColor" fill-opacity="0.16" />
          <path d="m8.8 14-1.2 6.8 4.4-2.3 4.4 2.3L15.2 14" />
          <path d="m12 6.8.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2L12 6.8Z" />
        }
        @case ('layers') {
          <path
            d="m12 3.6 8.5 4.4L12 12.4 3.5 8 12 3.6Z"
            fill="currentColor"
            fill-opacity="0.16"
          />
          <path d="m3.5 12.2 8.5 4.4 8.5-4.4" />
          <path d="m3.5 16.4 8.5 4.4 8.5-4.4" />
        }
      }
    </svg>
  `,
  host: { class: 'inline-flex shrink-0 items-center justify-center align-middle' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiIcon {
  readonly name = input.required<UiIconName>()
  readonly size = input<UiIconSize>('md')

  protected readonly svgClass = computed(() => `${SIZE_CLASSES[this.size()]} block shrink-0`)
}
