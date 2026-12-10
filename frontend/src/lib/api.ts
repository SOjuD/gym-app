type ErrorResponse = { detail?: unknown };

async function getErrorMessage(response: Response): Promise<string> {
  const body: ErrorResponse = await response.json().catch(() => ({}));
  if (typeof body.detail === 'string') {
    return body.detail;
  }
  if (response.status === 422) {
    return 'Проверьте значения: названия, диапазоны и количество подходов.';
  }
  return 'Сервер не сохранил изменения. Повторите попытку.';
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw Error('Нет связи с сервером. Изменения не сохранены. Повторите попытку.');
  }
  if (!response.ok) {
    throw Error(await getErrorMessage(response));
  }
  return response.json();
}
