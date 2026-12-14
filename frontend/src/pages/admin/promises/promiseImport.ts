
import type { PromiseImportFile } from '../../../api/admin'

export type PromiseImportValidation =
    | { ok: true; data: PromiseImportFile }
    | { ok: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object'
        && value !== null
        && !Array.isArray(value)
}

/**
 * Basic client-side validation of an imported JSON file.
 * Detailed validation is handled by the backend.
 */
export function parsePromiseImport(
    text: string,
): PromiseImportValidation {
    let parsed: unknown

    try {
        parsed = JSON.parse(text.replace(/^\uFEFF/, ''))
    } catch {
        return {
            ok: false,
            error: 'Súbor neobsahuje platný JSON.',
        }
    }

    if (!isRecord(parsed)) {
        return {
            ok: false,
            error: 'JSON musí obsahovať objekt.',
        }
    }

    if (parsed.meta !== undefined && !isRecord(parsed.meta)) {
        return {
            ok: false,
            error: 'Pole "meta" musí byť objekt.',
        }
    }

    if (!Array.isArray(parsed.sluby)) {
        return {
            ok: false,
            error: 'JSON musí obsahovať pole "sluby".',
        }
    }

    if (parsed.sluby.length === 0) {
        return {
            ok: false,
            error: 'Súbor neobsahuje žiadne sľuby.',
        }
    }

    for (const [index, item] of parsed.sluby.entries()) {
        const number = index + 1

        if (!isRecord(item)) {
            return {
                ok: false,
                error: `Sľub č. ${number} musí byť objekt.`,
            }
        }

        for (const field of ['strana', 'nazov', 'telo'] as const) {
            const value = item[field]

            if (typeof value !== 'string' || !value.trim()) {
                return {
                    ok: false,
                    error: `Sľub č. ${number}: pole "${field}" musí obsahovať text.`,
                }
            }
        }

        if (
            typeof item.strana === 'string'
            && Array.from(item.strana).length > 200
        ) {
            return {
                ok: false,
                error: `Sľub č. ${number}: pole "strana" môže mať najviac 200 znakov.`,
            }
        }

        if (
            typeof item.nazov === 'string'
            && Array.from(item.nazov).length > 300
        ) {
            return {
                ok: false,
                error: `Sľub č. ${number}: pole "nazov" môže mať najviac 300 znakov.`,
            }
        }
    }

    // Optional fields are preserved and validated by the backend.
    return {
        ok: true,
        data: parsed as PromiseImportFile,
    }
}
