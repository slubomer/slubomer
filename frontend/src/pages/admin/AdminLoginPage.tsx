import { LoginForm, type LoginNotice } from './components/LoginForm'
import { LoginShowcase } from './components/LoginShowcase'

/** `#/admin/prihlasenie` – one card centred on the screen: brand panel (desktop only) and the login form. */
export function AdminLoginPage({ notice }: { notice?: LoginNotice }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-sage p-3 text-ink sm:p-5 lg:p-8">
      {/* Below desktop only the form is shown, so the card stays form-sized. */}
      <div className="grid w-full max-w-[520px] gap-3 rounded-[28px] bg-white p-3 shadow-panel lg:min-h-[680px] lg:max-w-[1160px] lg:grid-cols-2">
        <LoginShowcase />

        <div className="flex min-w-0 flex-col px-3 pt-3 pb-2 sm:px-6 lg:px-8 lg:pt-4">
          <main id="main-content" className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10 lg:py-12">
            <LoginForm notice={notice} />
          </main>
        </div>
      </div>
    </div>
  )
}
