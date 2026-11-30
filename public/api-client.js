const NETWORK_MESSAGE = '서버에 연결하지 못했어요. 연결을 확인하고 현재 발견을 이어주세요.';

export function createApiClient({
  fetchImpl = fetch,
  timeoutMs = 15000,
  getRecordScope = () => null,
} = {}) {
  return async function request(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const scope = body === undefined ? null : getRecordScope();
      const response = await fetchImpl('/api' + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers:
          body === undefined
            ? {}
            : {
                'Content-Type': 'application/json',
                ...(typeof scope === 'string' && scope ? { 'X-VereUM-Record-Scope': scope } : {}),
              },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal,
      });
      let data;
      try {
        data = await response.json();
      } catch (error) {
        if (controller.signal.aborted) throw error;
        throw new Error('응답을 읽을 수 없어요. 서버 연결을 확인해주세요.');
      }
      if (!response.ok) {
        const error = new Error(data.error?.message ?? '요청을 마치지 못했어요.');
        error.code = data.error?.code;
        error.status = response.status;
        throw error;
      }
      return data;
    } catch (error) {
      if (controller.signal.aborted)
        throw new Error('응답이 오래 걸리고 있어요. 다시 연결한 뒤 현재 발견을 이어주세요.');
      if (error instanceof TypeError) throw new Error(NETWORK_MESSAGE);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
}
