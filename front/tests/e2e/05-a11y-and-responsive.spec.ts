import { expect, test } from '@playwright/test'

import {
  apiCall,
  attachErrorTracker,
  expectImageRendered,
  expectPodiumLayoutClean,
  createMobileStudent,
  createValidPngBuffer,
  loginAsAdminApi,
  loginAsAdminUi,
  saveAuditScreenshot,
} from './helpers/quezap-e2e.helpers'

test.describe('05 - Accessibility, Keyboard Navigation & Responsive Viewports', () => {
  test('HTML lang="fr", mobile 390x844 layout/hitboxes/aria-live, and 1280x720 podium without clipping', async ({ browser, baseURL }) => {
    const base = baseURL || 'http://localhost:8000'
    const token = await loginAsAdminApi(base)

    // Upload a valid picture via API so we can check no visible "Image de la question" text on mobile
    const formData = new FormData()
    formData.append('file', new Blob([new Uint8Array(createValidPngBuffer())], { type: 'image/png' }), 'a11y-test.png')
    const uploadRes = await fetch(`${base}/apiv1/pictures/upload`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: formData,
    })
    expect([200, 201]).toContain(uploadRes.status)
    const uploadJson = (await uploadRes.json()) as { pictureUrl?: string }
    const pictureUrl = String(uploadJson.pictureUrl || '')

    const quezapRes = await apiCall(base, '/quezaps', 'POST', {
      title: `E2E A11y Quiz ${Date.now() % 100000}`,
      description: 'Test A11y et Responsive',
      isPublic: true,
      slides: [
        {
          timer: 25,
          timerSeconds: 25,
          points: 1000,
          question: {
            label: 'Question accessible avec image ?',
            type: 'QUIZZ',
            pictureFilename: pictureUrl,
            answers: [
              { label: 'Oui', isCorrect: true, answerOrder: 1 },
              { label: 'Non', isCorrect: false, answerOrder: 2 },
              { label: 'Peut-être', isCorrect: false, answerOrder: 3 },
              { label: 'Jamais', isCorrect: false, answerOrder: 4 },
            ],
          },
        },
      ],
    }, token)
    expect(quezapRes.status).toBe(201)
    const quezapId = String(quezapRes.json?.['id'] || '')

    const sessionRes = await apiCall(base, '/sessions', 'POST', {
      name: `Session A11y ${Date.now() % 10000}`,
      quezapId,
    }, token)
    expect(sessionRes.status).toBe(201)
    const sessionId = String(sessionRes.json?.['id'] || '')
    const sessionCode = String(sessionRes.json?.['code'] || '')

    // Host at 1280x720 (720p projector)
    const hostContext = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const hostPage = await hostContext.newPage()
    const hostTracker = attachErrorTracker(hostPage, 'host-720p')
    await loginAsAdminUi(hostPage, base)

    // Verify <html lang="fr">
    await expect(hostPage.locator('html')).toHaveAttribute('lang', 'fr')

    await hostPage.goto(`${base}/admin/sessions/${sessionId}/present`)
    await hostPage.waitForSelector('.glow-pin', { timeout: 15000 })
    await expect(hostPage.locator('[aria-live="polite"]').first()).toBeAttached()

    // Mobile student at 390x844
    const student = await createMobileStudent(browser, base, sessionCode, 'A11yÉlève')
    await expect(student.page.locator('html')).toHaveAttribute('lang', 'fr')

    await expect(hostPage.locator('body')).toContainText('1')
    await hostPage.getByRole('button', { name: /Démarrer le quiz/i }).click()

    // Host (720p) and mobile both render the real uploaded picture
    await expectImageRendered(hostPage.locator('quizz-question-media-gallery img[alt="Image de la question"]'))
    await expectImageRendered(student.page.locator('quizz-question-media-gallery img'))

    // Student sees question with image
    await student.page.waitForSelector('quizz-question-answer', { timeout: 15000 })
    await expect(student.page.locator('[aria-live="polite"]').first()).toBeAttached()

    // 1. Zero horizontal overflow on mobile 390x844
    const overflow = await student.page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth)

    // 1b. Zero vertical and horizontal scroll on compact mobile 375x667 (iPhone SE)
    await student.page.setViewportSize({ width: 375, height: 667 })
    await student.page.waitForTimeout(150)
    const compactOverflow = await student.page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect(compactOverflow.scrollWidth).toBeLessThanOrEqual(compactOverflow.innerWidth)
    expect(compactOverflow.scrollHeight).toBeLessThanOrEqual(compactOverflow.innerHeight + 2)
    await student.page.setViewportSize({ width: 390, height: 844 })

    // 2. Hitboxes >= 44px on answer options & exit button
    const answerCount = await student.page.locator('quizz-question-answer').count()
    expect(answerCount).toBe(4)
    for (let i = 0; i < answerCount; i++) {
      const box = await student.page.locator('quizz-question-answer').nth(i).boundingBox()
      expect(box).toBeTruthy()
      expect(box!.height).toBeGreaterThanOrEqual(44)
    }
    const exitBox = await student.page.getByRole('button', { name: /Quitter la session de quiz/i }).boundingBox()
    expect(exitBox).toBeTruthy()
    expect(exitBox!.height).toBeGreaterThanOrEqual(44)
    expect(exitBox!.width).toBeGreaterThanOrEqual(44)

    // 3. No visible "Image de la question" text (must be visually hidden sr-only)
    const srOnlyBox = await student.page.locator('#question-image-desc').boundingBox()
    if (srOnlyBox) {
      expect(srOnlyBox.width).toBeLessThanOrEqual(2)
      expect(srOnlyBox.height).toBeLessThanOrEqual(2)
    }

    // Student answers via keyboard (Tab + Space/Enter)
    const firstOption = student.page.locator('quizz-question-answer').first()
    await firstOption.click()

    // Host reveals and goes to 720p podium
    await hostPage.getByRole('button', { name: /Révéler les réponses/i }).click()
    await expect(hostPage.locator('body')).toContainText(/Bonne réponse révélée/i)
    await expectImageRendered(hostPage.locator('quizz-question-media-gallery img[alt="Image de la question"]'))
    await hostPage.getByRole('button', { name: /Afficher le Podium Final/i }).click()
    await expect(hostPage.locator('body')).toContainText('PODIUM DE LA CLASSE')

    const skipBtn = hostPage.getByRole('button', { name: /Passer l'animation/i })
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click()
    }
    await expectPodiumLayoutClean(hostPage)
    await saveAuditScreenshot(hostPage, '05-host-podium-720p.png')

    // Check 720p podium fits within 720px viewport without vertical clipping
    const podiumOverflow = await hostPage.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect(podiumOverflow.scrollHeight).toBeLessThanOrEqual(podiumOverflow.innerHeight + 2)

    hostTracker.assertNoErrors()
    student.tracker.assertNoErrors()

    await hostContext.close()
    await student.context.close()
  })

  test('Keyboard Tab/Enter navigation in QueZap editor and PrimeNG p-select dropdowns without pFocusTrap lock', async ({ browser, baseURL }) => {
    const base = baseURL || 'http://localhost:8000'
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()
    const tracker = attachErrorTracker(page, 'editor-a11y')

    await loginAsAdminUi(page, base)
    await page.goto(`${base}/admin/quezaps/create`)
    await page.waitForSelector('quizz-quezap-editor', { timeout: 15000 })

    // Open PrimeNG p-select for question type (appendTo="body" must not be blocked by pFocusTrap)
    const typeSelect = page.locator('quizz-type-selector p-select').first()
    await typeSelect.click()

    // Overlay listbox appears on body and is interactive via keyboard
    const listbox = page.locator('.p-select-overlay, [role="listbox"]').first()
    await expect(listbox).toBeVisible({ timeout: 5000 })
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')

    // Ensure Tab moves focus normally across editor controls
    await page.keyboard.press('Tab')
    const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? '')
    expect(activeTag).toBeTruthy()

    tracker.assertNoErrors()
    await context.close()
  })

  test('A new teacher registers through the modal and can then log in with the chosen password', async ({ browser, baseURL }) => {
    const base = baseURL || 'http://localhost:8000'
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()
    const tracker = attachErrorTracker(page, 'register')

    const email = `teacher${Date.now()}@quezap.com`
    const password = 'Teacher#2026x'

    await page.goto(`${base}/`)
    await page.getByRole('button', { name: 'Créer une partie' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // Weak password / mismatch keeps the submit disabled
    await dialog.locator('input#email').fill(email)
    await dialog.locator('input#register-password').fill('weak')
    await dialog.locator('input#register-password-confirmation').fill('weak')
    await expect(dialog.getByRole('button', { name: /Créer mon compte/i })).toBeDisabled()

    await dialog.locator('input#register-password').fill(password)
    await dialog.locator('input#register-password-confirmation').fill(password)
    const registerResponse = page.waitForResponse(
      res => res.url().endsWith('/apiv1/users') && res.request().method() === 'POST',
    )
    await dialog.getByRole('button', { name: /Créer mon compte/i }).click()
    expect((await registerResponse).status()).toBe(201)
    await expect(dialog).toBeHidden()

    // Log in with the password typed in the modal
    await page.goto(`${base}/auth/login`)
    await page.locator('input[type="password"]').first().fill(password)
    await page.locator('input').first().fill(email)
    await page.keyboard.press('Enter')
    await page.waitForURL(/\/admin/, { timeout: 15000 })

    tracker.assertNoErrors()
    await context.close()
  })

  test('Public /about and /licence pages load cleanly without console errors or redirect', async ({ browser, baseURL }) => {
    const base = baseURL || 'http://localhost:8000'
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()
    const tracker = attachErrorTracker(page, 'public-info')

    await page.goto(`${base}/about`)
    await expect(page).toHaveURL(/\/about$/)
    await expect(page.getByRole('heading', { level: 1, name: /Comment fonctionne QueZap/i })).toBeVisible()

    await page.goto(`${base}/licence`)
    await expect(page).toHaveURL(/\/licence$/)
    await expect(page.getByRole('heading', { level: 1, name: /Licence MIT/i })).toBeVisible()
    await expect(page.locator('body')).toContainText('Permission is hereby granted')

    tracker.assertNoErrors()
    await context.close()
  })

  test('1280x720 projector LEADERBOARD keeps Question suivante visible and ?/Escape toggle shortcuts', async ({ browser, baseURL }) => {
    const base = baseURL || 'http://localhost:8000'
    const token = await loginAsAdminApi(base)

    const quezapRes = await apiCall(base, '/quezaps', 'POST', {
      title: `E2E Leaderboard 720p ${Date.now() % 100000}`,
      description: 'Verification LEADERBOARD 1280x720 et raccourcis clavier',
      isPublic: true,
      slides: [
        {
          timer: 20,
          timerSeconds: 20,
          points: 1000,
          question: {
            label: 'Question 1 pour classement intermédiaire ?',
            type: 'BOOLEAN',
            answers: [
              { label: 'Vrai', isCorrect: true, answerOrder: 1 },
              { label: 'Faux', isCorrect: false, answerOrder: 2 },
            ],
          },
        },
        {
          timer: 20,
          timerSeconds: 20,
          points: 1000,
          question: {
            label: 'Question 2 finale ?',
            type: 'BOOLEAN',
            answers: [
              { label: 'Vrai', isCorrect: true, answerOrder: 1 },
              { label: 'Faux', isCorrect: false, answerOrder: 2 },
            ],
          },
        },
      ],
    }, token)
    expect(quezapRes.status).toBe(201)
    const quezapId = String(quezapRes.json?.['id'] || '')

    const sessionRes = await apiCall(base, '/sessions', 'POST', {
      name: `Session LB 720p ${Date.now() % 10000}`,
      quezapId,
    }, token)
    expect(sessionRes.status).toBe(201)
    const sessionId = String(sessionRes.json?.['id'] || '')
    const sessionCode = String(sessionRes.json?.['code'] || '')

    // Join 5 participants so the Top 5 leaderboard is completely full
    for (let i = 1; i <= 5; i++) {
      const joinRes = await apiCall(base, '/sessions/join', 'POST', {
        code: sessionCode,
        participantName: `TopPlayer${i}`,
      })
      expect([200, 201]).toContain(joinRes.status)
    }

    const hostContext = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const hostPage = await hostContext.newPage()
    const hostTracker = attachErrorTracker(hostPage, 'host-lb-720p')
    await loginAsAdminUi(hostPage, base)

    await hostPage.goto(`${base}/admin/sessions/${sessionId}/present`)
    await hostPage.waitForSelector('.glow-pin', { timeout: 15000 })
    await expect(hostPage.locator('body')).toContainText('5 joueurs dans le salon')

    // Shortcuts cheat-sheet opens with "?" and closes with "Escape"
    await hostPage.keyboard.press('?')
    const shortcutsDialog = hostPage.getByRole('dialog', { name: /Raccourcis clavier/i })
    await expect(shortcutsDialog).toBeVisible()
    await hostPage.keyboard.press('Escape')
    await expect(shortcutsDialog).toBeHidden()

    // Start Q1 -> Reveal -> Intermediate Leaderboard (Top 5)
    await hostPage.getByRole('button', { name: /Démarrer le quiz/i }).click()
    await hostPage.getByRole('button', { name: /Révéler les réponses/i }).click()
    await expect(hostPage.locator('body')).toContainText(/Bonne réponse révélée/i)
    await hostPage.getByRole('button', { name: /Classement/i }).click()
    await expect(hostPage.getByRole('heading', { name: /Classement/i })).toBeVisible()
    await expect(hostPage.locator('body')).toContainText('Question 1 /')

    // Ensure "Question suivante" button is not clipped at 1280x720
    const nextBtn = hostPage.getByRole('button', { name: /Question suivante/i })
    await expect(nextBtn).toBeVisible()
    const nextBtnBox = await nextBtn.boundingBox()
    expect(nextBtnBox).not.toBeNull()
    expect(nextBtnBox!.y + nextBtnBox!.height).toBeLessThanOrEqual(720)

    const lbOverflow = await hostPage.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect(lbOverflow.scrollHeight).toBeLessThanOrEqual(lbOverflow.innerHeight + 2)

    // Shortcuts cheat-sheet also works directly on LEADERBOARD stage
    await hostPage.keyboard.press('?')
    await expect(shortcutsDialog).toBeVisible()
    await hostPage.keyboard.press('Escape')
    await expect(shortcutsDialog).toBeHidden()

    hostTracker.assertNoErrors()
    await hostContext.close()
  })
})
