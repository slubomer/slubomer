import { isApiError } from '../../../api/errors'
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


export type PromiseImportIssue = {
    location: string
    message: string
}

function formatImportLocation(raw: unknown): string {
    if (!Array.isArray(raw)) {
        return 'Importný súbor'
    }

    const valid = raw.every(
        (part: unknown) =>
            typeof part === 'string' ||
            (
                typeof part === 'number' &&
                Number.isSafeInteger(part) &&
                part >= 0
            ),
    )

    if (!valid) return 'Importný súbor'

    const path = raw[0] === 'body'
        ? raw.slice(1)
        : raw.slice()

    const labels: string[] = []

    if (
        path[0] === 'sluby' &&
        typeof path[1] === 'number'
    ) {
        labels.push(`Sľub č. ${path[1] + 1}`)
        path.splice(0, 2)
    }

    for (const part of path) {
        labels.push(
            typeof part === 'number'
                ? `položka č. ${part + 1}`
                : part,
        )
    }

    return labels.join(' – ') || 'Importný súbor'
}

function formatImportIssueMessage(
    item: Record<string, unknown>,
    message: string,
): string {
    const context: Record<string, unknown> =
        isRecord(item.ctx) ? item.ctx : {}

    switch (item.type) {
        case 'missing':
            return 'Povinné pole chýba.'

        case 'string_type':
            return 'Hodnota musí byť text.'

        case 'string_too_short':
            if (typeof context.min_length === 'number') {
                return `Text musí mať aspoň ${context.min_length} znakov.`
            }
            break

        case 'string_too_long':
            if (typeof context.max_length === 'number') {
                return `Text môže mať najviac ${context.max_length} znakov.`
            }
            break

        case 'greater_than_equal':
            if (typeof context.ge === 'number') {
                return `Hodnota musí byť aspoň ${context.ge}.`
            }
            break

        case 'less_than_equal':
            if (typeof context.le === 'number') {
                return `Hodnota môže byť najviac ${context.le}.`
            }
            break

        case 'int_parsing':
        case 'int_type':
        case 'int_from_float':
            return 'Hodnota musí byť celé číslo.'

        case 'float_parsing':
        case 'float_type':
            return 'Hodnota musí byť číslo.'

        case 'bool_parsing':
        case 'bool_type':
            return 'Zadaj hodnotu true alebo false.'

        case 'url_parsing':
        case 'url_scheme':
        case 'url_type':
            return 'Zadaj platnú URL adresu.'

        case 'date_parsing':
        case 'date_type':
        case 'date_from_datetime_parsing':
        case 'date_from_datetime_inexact':
            return 'Zadaj platný dátum vo formáte RRRR-MM-DD.'

        case 'list_type':
            return 'Hodnota musí byť pole.'

        case 'model_type':
        case 'model_attributes_type':
            return 'Hodnota musí byť objekt.'

        case 'value_error':
            return message.replace(/^Value error,\s*/, '')
    }

    // Preserve the original message for unknown error types.
    return message
}

/** Converts FastAPI validation errors into readable import issues. */
export function promiseImportIssuesFromApi(
    error: unknown,
): PromiseImportIssue[] {
    if (
        !isApiError(error) ||
        error.kind !== 'http' ||
        error.status !== 422 ||
        !Array.isArray(error.detail)
    ) {
        return []
    }

    const issues: PromiseImportIssue[] = []

    for (const item of error.detail) {
        if (
            !isRecord(item) ||
            typeof item.msg !== 'string' ||
            !item.msg.trim()
        ) {
            continue
        }

        issues.push({
            location: formatImportLocation(item.loc),
            message: formatImportIssueMessage(item, item.msg),
        })
    }

    return issues
}
