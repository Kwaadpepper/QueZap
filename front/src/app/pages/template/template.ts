import { JsonPipe } from '@angular/common'
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { RouterModule } from '@angular/router'

import { AccordionModule } from '@openng/optimus-ui/accordion'
import { MessageService } from '@openng/optimus-ui/api'
import { AutoCompleteModule } from '@openng/optimus-ui/autocomplete'
import { BadgeModule } from '@openng/optimus-ui/badge'
import { ButtonModule } from '@openng/optimus-ui/button'
import { CardModule } from '@openng/optimus-ui/card'
import { CheckboxModule } from '@openng/optimus-ui/checkbox'
import { DialogModule } from '@openng/optimus-ui/dialog'
import { DividerModule } from '@openng/optimus-ui/divider'
import { FieldsetModule } from '@openng/optimus-ui/fieldset'
import { InputNumberModule } from '@openng/optimus-ui/inputnumber'
import { InputTextModule } from '@openng/optimus-ui/inputtext'
import { MessageModule } from '@openng/optimus-ui/message'
import { PanelModule } from '@openng/optimus-ui/panel'
import { ProgressBarModule } from '@openng/optimus-ui/progressbar'
import { RadioButtonModule } from '@openng/optimus-ui/radiobutton'
import { RatingModule } from '@openng/optimus-ui/rating'
import { SelectModule } from '@openng/optimus-ui/select'
import { SliderModule } from '@openng/optimus-ui/slider'
import { TabsModule } from '@openng/optimus-ui/tabs'
import { TagModule } from '@openng/optimus-ui/tag'
import { ToastModule } from '@openng/optimus-ui/toast'
import { ToggleSwitchModule } from '@openng/optimus-ui/toggleswitch'

import { BrandLogo } from '@quezap/shared/components/brand-logo/brand-logo'
import { IconFacade } from '@quezap/shared/components/icon/icon-facade'
import { PodiumBadge, PodiumBadgeVariant } from '@quezap/shared/components/podium-badge/podium-badge'
import { UiIcon, UiIconName } from '@quezap/shared/components/ui-icon/ui-icon'

interface QuestionFormatOption {
  name: string
  code: string
}

interface QuizTopic {
  name: string
  category: string
  difficulty: string
}

@Component({
  selector: 'quizz-template',
  imports: [
    RouterModule,
    AccordionModule,
    AutoCompleteModule,
    BadgeModule,
    ButtonModule,
    CardModule,
    CheckboxModule,
    DialogModule,
    DividerModule,
    FieldsetModule,
    FormsModule,
    InputNumberModule,
    InputTextModule,
    JsonPipe,
    MessageModule,
    PanelModule,
    ProgressBarModule,
    RadioButtonModule,
    RatingModule,
    SelectModule,
    SliderModule,
    TabsModule,
    TagModule,
    ToastModule,
    ToggleSwitchModule,
    IconFacade,
    BrandLogo,
    UiIcon,
    PodiumBadge,
  ],
  providers: [MessageService],
  templateUrl: './template.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Template {
  protected readonly title = signal('QueZap — Classroom Studio')

  protected readonly colorShades: number[] = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]

  protected readonly fullColorNames: string[] = [
    'primary',
    'surface',
    'indigo',
    'amber',
    'emerald',
    'rose',
    'sky',
    'violet',
    'slate',
  ]

  protected readonly uiIcons: UiIconName[] = [
    'zap',
    'graduation-cap',
    'hand-wave',
    'clipboard-list',
    'gamepad',
    'rocket',
    'palette',
    'trophy',
    'timer',
    'hourglass',
    'pause-circle',
    'pencil-spark',
    'sparkles',
    'flame',
    'bar-chart',
    'users',
    'dice',
    'lock',
    'check-circle',
    'x-circle',
    'x-mark',
    'alert-triangle',
    'info-circle',
    'ban',
    'eye',
    'star',
    'fast-forward',
    'party',
    'drum',
    'handshake',
    'award',
    'layers',
  ]

  protected readonly podiumVariants: { variant: PodiumBadgeVariant, label: string }[] = [
    { variant: 'crown', label: 'Couronne' },
    { variant: 'gold', label: 'Médaille or' },
    { variant: 'silver', label: 'Médaille argent' },
    { variant: 'bronze', label: 'Médaille bronze' },
    { variant: 'trophy-crest', label: 'Trophée' },
    { variant: 'celebration', label: 'Célébration' },
    { variant: 'look-board', label: 'Regarde le tableau' },
    { variant: 'pause-stage', label: 'Pause' },
  ]

  protected readonly questionFormats: QuestionFormatOption[] = [
    { name: 'QCM (choix multiple)', code: 'QUIZZ' },
    { name: 'Vrai / Faux', code: 'BOOLEAN' },
    { name: 'Deux options', code: 'BINARY' },
    { name: 'Cash (saisie libre)', code: 'CASH' },
  ]

  protected readonly quizTopics: QuizTopic[] = [
    { name: 'Révolution française', category: 'Histoire', difficulty: 'Moyen' },
    { name: 'Système solaire', category: 'Sciences', difficulty: 'Facile' },
    { name: 'Capitales européennes', category: 'Géographie', difficulty: 'Facile' },
    { name: 'Algorithmique et logique', category: 'Numérique', difficulty: 'Difficile' },
    { name: 'Littérature classique', category: 'Français', difficulty: 'Moyen' },
  ]

  protected readonly selectedTopics = signal<QuizTopic[]>([])
  protected readonly filteredTopics = signal<QuizTopic[]>([])
  protected readonly checked = false
  protected readonly selectedDifficulty = 'Facile'
  protected readonly switchValue = false
  protected readonly rating = 3
  protected readonly sliderValue = 50
  protected readonly numberValue = 30
  protected readonly textareaValue = ''
  protected readonly visible = signal(false)

  private readonly messageService = inject(MessageService)

  showToast(severity: 'success' | 'info' | 'warn' | 'error') {
    const messages = {
      success: { summary: 'Succès', detail: 'Le quiz a bien été enregistré.' },
      info: { summary: 'Information', detail: 'La session est prête à être projetée.' },
      warn: { summary: 'Attention', detail: 'Il reste 10 secondes avant la fin du minuteur.' },
      error: { summary: 'Erreur', detail: 'Une erreur est survenue lors de l\'envoi.' },
    }

    this.messageService.add({
      severity,
      ...messages[severity],
      life: 3000,
    })
  }

  showDialog() {
    this.visible.set(true)
  }

  searchTopics(event: { query: string }) {
    this.filteredTopics.set(
      this.quizTopics.filter(topic =>
        topic.name.toLowerCase().includes(event.query.toLowerCase())
        || topic.category.toLowerCase().includes(event.query.toLowerCase()),
      ),
    )
  }

  getColorName(baseName: string, shade: number): string {
    return `${baseName}-${shade}`
  }

  getCardBackgroundStyles(baseName: string, shade: number): Record<string, string> {
    const cssVarName = `--p-${baseName}-${shade}`
    return { 'background-color': `var(${cssVarName})` }
  }
}
