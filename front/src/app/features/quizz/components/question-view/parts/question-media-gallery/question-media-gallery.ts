import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  signal,
} from '@angular/core'

export interface GalleryMediaItem {
  readonly url: string
  readonly alt: string
}

@Component({
  selector: 'quizz-question-media-gallery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: flex;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
  `],
  host: { '(document:keydown.escape)': 'onEscapeKey($event)' },
  template: `
    @let items = mediaItems();
    @if (items.length === 1) {
      @let img = items[0];
      <div
        class="flex h-full min-h-0 w-full items-center justify-center overflow-hidden"
        style="container-type: size;"
      >
        @if (interactiveZoom()) {
          <button
            type="button"
            class="inline-flex max-h-[100cqh] max-w-[100cqw] cursor-zoom-in items-center justify-center
              rounded-xl border-0 bg-transparent p-0 transition-transform duration-200
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
            [attr.aria-label]="'Agrandir : ' + img.alt"
            (click)="openZoom(img)"
          >
            <img
              class="max-h-[100cqh] max-w-[100cqw] rounded-xl border-2 border-white/80 object-contain shadow-xl"
              style="height: auto; width: auto;"
              [src]="img.url"
              [alt]="img.alt"
            />
          </button>
        } @else {
          <img
            class="max-h-[100cqh] max-w-[100cqw] rounded-xl border-2 border-white/80 object-contain shadow-xl"
            style="height: auto; width: auto;"
            [src]="img.url"
            [alt]="img.alt"
          />
        }
      </div>
    } @else if (items.length === 2) {
      <div class="flex h-full min-h-0 w-full items-center justify-center gap-2 sm:gap-4">
        @for (img of items; track img.url + '-' + $index) {
          <div
            class="flex h-full min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden"
            style="container-type: size;"
          >
            @if (interactiveZoom()) {
              <button
                type="button"
                class="inline-flex max-h-[100cqh] max-w-[100cqw] cursor-zoom-in items-center justify-center
                  rounded-xl border-0 bg-transparent p-0 transition-transform duration-200
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
                [attr.aria-label]="'Agrandir : ' + img.alt"
                (click)="openZoom(img)"
              >
                <img
                  class="max-h-[100cqh] max-w-[100cqw] rounded-xl border-2 border-white/80 object-contain shadow-xl"
                  style="height: auto; width: auto;"
                  [src]="img.url"
                  [alt]="img.alt"
                />
              </button>
            } @else {
              <img
                class="max-h-[100cqh] max-w-[100cqw] rounded-xl border-2 border-white/80 object-contain shadow-xl"
                style="height: auto; width: auto;"
                [src]="img.url"
                [alt]="img.alt"
              />
            }
          </div>
        }
      </div>
    }

    @if (interactiveZoom() && zoomedImage(); as active) {
      <div
        class="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-slate-950/95 p-3"
        role="dialog"
        aria-modal="true"
        tabindex="0"
        [attr.aria-label]="active.alt + ' — appuyer pour fermer'"
        (click)="closeZoom()"
        (keydown)="onOverlayKeydown($event)"
      >
        <img
          class="max-h-[92dvh] max-w-[94vw] rounded-2xl border-2 border-white/25 object-contain shadow-2xl"
          [src]="active.url"
          [alt]="active.alt"
        />
      </div>
    }
  `,
})
export class QuestionMediaGallery {
  readonly primaryUrl = input<string | undefined>()
  readonly secondaryUrl = input<string | undefined>()
  readonly interactiveZoom = input<boolean>(true)
  readonly primaryAlt = input<string>('Image de la question')
  readonly secondaryAlt = input<string>('Seconde image de la question')

  protected readonly zoomedImage = signal<GalleryMediaItem | null>(null)

  protected readonly mediaItems = computed<readonly GalleryMediaItem[]>(() => {
    const items: GalleryMediaItem[] = []
    const first = this.primaryUrl()?.trim()
    const second = this.secondaryUrl()?.trim()
    if (first) {
      items.push({ url: first, alt: this.primaryAlt() })
    }
    if (second) {
      items.push({ url: second, alt: this.secondaryAlt() })
    }
    return items
  })

  constructor() {
    effect(() => {
      const items = this.mediaItems()
      const interactive = this.interactiveZoom()
      const currentZoom = this.zoomedImage()
      if (!interactive || (currentZoom && !items.some(item => item.url === currentZoom.url))) {
        this.zoomedImage.set(null)
      }
    })
  }

  protected openZoom(item: GalleryMediaItem): void {
    if (!this.interactiveZoom()) {
      return
    }
    this.zoomedImage.set(item)
  }

  protected closeZoom(): void {
    this.zoomedImage.set(null)
  }

  protected onEscapeKey(event: Event): void {
    if (this.zoomedImage() === null) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    this.closeZoom()
  }

  protected onOverlayKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      this.closeZoom()
    }
  }
}
