export const API = 'https://api.deadlock-api.com/v1';

export async function getJson<T>(path: string): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await fetch(`${API}${path}`);
      if (res.ok) return (await res.json()) as T;
      if (attempt >= 5) throw new Error(`${res.status} ${path}`);
    } catch (err) {
      if (attempt >= 5) throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
  }
}
