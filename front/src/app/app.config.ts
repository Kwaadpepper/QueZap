import { provideHttpClient, withInterceptors } from '@angular/common/http'
import {
  ApplicationConfig, enableProdMode, ErrorHandler, isDevMode, provideAppInitializer,
  provideBrowserGlobalErrorListeners, provideZonelessChangeDetection,
} from '@angular/core'
import { provideSignalFormsConfig } from '@angular/forms/signals'
import { NG_STATUS_CLASSES } from '@angular/forms/signals/compat'
import { provideRouter, TitleStrategy, withComponentInputBinding } from '@angular/router'
import { provideServiceWorker } from '@angular/service-worker'

import { MessageService, Translation } from '@openng/optimus-ui/api'
import { provideOptimus } from '@openng/optimus-ui/config'

import { environment } from '@quezap/env/environment'
import Quezap from '@quezap/themes/quezap'

import { AppInitializer } from './app.initializer'
import { routes } from './app.routes'
import { provideHeyApiClient } from './core/api-client/client/client.gen'
import { client } from './core/api-client/client.gen'
import { createErrorNotifier, ERROR_NOTIFIER, GlobalErrorHandler } from './core/errors'
import { loadingProgressionInterceptor } from './core/interceptors/loading-progression/loading-progression-interceptor'
import { refreshSessionInterceptor } from './core/interceptors/refresh-session/refresh-session-interceptor'
import { Config } from './core/services/config/config'
import { DynamicTitleStrategy } from './core/strategies/dynamic-title'
import {
  ACCOUNT_ACTIVATION_SERVICE,
  AccountActivationHttpService,
  AccountActivationMockService,
} from './features/activation/services'
import { REGISTER_SERVICE, RegisterHttpService, RegisterMockService } from './features/admin/account/services'
import { QUEZAP_SERVICE, QuezapHttpService, QuezapMockService } from './features/admin/quezaps/services'
import { SESSION_SERVICE, SessionHttpService, SessionMockService } from './features/admin/sessions/services'
import { THEME_SERVICE, ThemeHttpService, ThemeMockService } from './features/admin/themes/services'
import { AUTHENTICATION_SERVICE, AuthenticationHttpService, AuthenticationMockService } from './features/auth/services'
import {
  SESSION_API_SERVICE, SESSION_OBSERVER_SERVICE,
  SessionApiHttpService, SessionApiMockService,
  SessionObserverMockService, SessionObserverSseService,
} from './features/quizz/services'

if (environment.env === 'prod') {
  enableProdMode()
}

const appProviders: ApplicationConfig['providers'] = [
  MessageService,
  { provide: Config, useClass: Config },
  { provide: ERROR_NOTIFIER, useFactory: createErrorNotifier, deps: [MessageService] },
  { provide: ErrorHandler, useClass: GlobalErrorHandler },
  {
    provide: AUTHENTICATION_SERVICE,
    useClass: environment.useMockData ? AuthenticationMockService : AuthenticationHttpService,
  },
  {
    provide: ACCOUNT_ACTIVATION_SERVICE,
    useClass: environment.useMockData ? AccountActivationMockService : AccountActivationHttpService,
  },
  {
    provide: REGISTER_SERVICE,
    useClass: environment.useMockData ? RegisterMockService : RegisterHttpService,
  },
  {
    provide: THEME_SERVICE,
    useClass: environment.useMockData ? ThemeMockService : ThemeHttpService,
  },
  {
    provide: QUEZAP_SERVICE,
    useClass: environment.useMockData ? QuezapMockService : QuezapHttpService,
  },
  {
    provide: SESSION_SERVICE,
    useClass: environment.useMockData ? SessionMockService : SessionHttpService,
  },
  {
    provide: SESSION_API_SERVICE,
    useClass: environment.useMockData ? SessionApiMockService : SessionApiHttpService,
  },
  {
    provide: SESSION_OBSERVER_SERVICE,
    useClass: environment.useMockData ? SessionObserverMockService : SessionObserverSseService,
  },
  { provide: TitleStrategy, useClass: DynamicTitleStrategy },
]

const optimusTranslations: Translation = {
  startsWith: 'Commence par',
  contains: 'Contient',
  notContains: 'Ne contient pas',
  endsWith: 'Se termine par',
  equals: 'Égal à',
  notEquals: 'Différent de',
  noFilter: 'Aucun filtre',
  lt: 'Inférieur à',
  lte: 'Inférieur ou égal à',
  gt: 'Supérieur à',
  gte: 'Supérieur ou égal à',
  is: 'Est',
  isNot: 'N’est pas',
  before: 'Avant',
  after: 'Après',
  dateIs: 'La date est',
  dateIsNot: 'La date n’est pas',
  dateBefore: 'La date est avant',
  dateAfter: 'La date est après',
  clear: 'Effacer',
  apply: 'Appliquer',
  matchAll: 'Tout correspond',
  matchAny: 'Au moins un correspond',
  addRule: 'Ajouter une règle',
  removeRule: 'Supprimer la règle',
  accept: 'Oui',
  reject: 'Non',
  choose: 'Choisir',
  completed: 'Terminé',
  upload: 'Envoyer',
  cancel: 'Annuler',
  pending: 'En attente',
  fileSizeTypes: ['o', 'Ko', 'Mo', 'Go', 'To', 'Po', 'Eo', 'Zo', 'Yo'],
  dayNames: ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
  dayNamesShort: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
  dayNamesMin: ['Di', 'Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa'],
  monthNames: [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
  ],
  monthNamesShort: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'],
  dateFormat: 'dd/mm/yy',
  firstDayOfWeek: 1,
  today: 'Aujourd’hui',
  weekHeader: 'Sem',
  weak: 'Faible',
  medium: 'Moyen',
  strong: 'Fort',
  passwordPrompt: 'Saisissez un mot de passe',
  emptyMessage: 'Aucun résultat',
  emptyFilterMessage: 'Aucun résultat',
  emptySearchMessage: 'Aucun résultat',
  emptySelectionMessage: 'Aucun élément sélectionné',
  selectionMessage: '{0} éléments sélectionnés',
  searchMessage: 'Résultats de recherche disponibles',
  fileChosenMessage: 'Fichiers',
  noFileChosenMessage: 'Aucun fichier choisi',
  chooseYear: 'Choisir une année',
  chooseMonth: 'Choisir un mois',
  chooseDate: 'Choisir une date',
  prevDecade: 'Décennie précédente',
  nextDecade: 'Décennie suivante',
  prevYear: 'Année précédente',
  nextYear: 'Année suivante',
  prevMonth: 'Mois précédent',
  nextMonth: 'Mois suivant',
  prevHour: 'Heure précédente',
  nextHour: 'Heure suivante',
  prevMinute: 'Minute précédente',
  nextMinute: 'Minute suivante',
  prevSecond: 'Seconde précédente',
  nextSecond: 'Seconde suivante',
  aria: {
    trueLabel: 'Vrai',
    falseLabel: 'Faux',
    nullLabel: 'Non sélectionné',
    star: '1 étoile',
    stars: '{star} étoiles',
    selectAll: 'Tout sélectionner',
    unselectAll: 'Tout désélectionner',
    close: 'Fermer',
    previous: 'Précédent',
    next: 'Suivant',
    navigation: 'Navigation',
    home: 'Accueil',
    scrollTop: 'Haut de page',
    moveTop: 'Déplacer en haut',
    moveUp: 'Monter',
    moveDown: 'Descendre',
    moveBottom: 'Déplacer en bas',
    moveToTarget: 'Déplacer vers la cible',
    moveToSource: 'Déplacer vers la source',
    moveAllToTarget: 'Tout déplacer vers la cible',
    moveAllToSource: 'Tout déplacer vers la source',
    pageLabel: 'Page {page}',
    firstPageLabel: 'Première page',
    lastPageLabel: 'Dernière page',
    nextPageLabel: 'Page suivante',
    prevPageLabel: 'Page précédente',
    rowsPerPageLabel: 'Éléments par page',
    previousPageLabel: 'Page précédente',
    jumpToPageDropdownLabel: 'Aller à la page',
    jumpToPageInputLabel: 'Saisir le numéro de page',
    selectRow: 'Ligne sélectionnée',
    unselectRow: 'Ligne désélectionnée',
    expandRow: 'Déplier la ligne',
    collapseRow: 'Replier la ligne',
    showFilterMenu: 'Afficher le menu de filtre',
    hideFilterMenu: 'Masquer le menu de filtre',
    filterOperator: 'Opérateur de filtre',
    filterConstraint: 'Contrainte de filtre',
    editRow: 'Modifier la ligne',
    saveEdit: 'Enregistrer la modification',
    cancelEdit: 'Annuler la modification',
    listView: 'Vue liste',
    gridView: 'Vue grille',
    slide: 'Diapositive',
    slideNumber: '{slideNumber}',
    zoomImage: 'Agrandir l’image',
    zoomIn: 'Zoom avant',
    zoomOut: 'Zoom arrière',
    rotateRight: 'Pivoter à droite',
    rotateLeft: 'Pivoter à gauche',
    listLabel: 'Liste des options',
  },
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideSignalFormsConfig({ classes: NG_STATUS_CLASSES }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([loadingProgressionInterceptor, refreshSessionInterceptor])),
    provideHeyApiClient(client),
    provideOptimus({
      overlayAppendTo: 'body',
      translation: optimusTranslations,
      theme: {
        preset: Quezap,
        options: {
          cssLayer: {
            name: 'optimus',
            order: 'theme, base, optimus',
          },
        },
      },
    }),
    provideAppInitializer(AppInitializer),
    provideServiceWorker('ngsw-worker.js', {
      enabled: environment.env === 'prod' && !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    ...appProviders,
  ],
}
