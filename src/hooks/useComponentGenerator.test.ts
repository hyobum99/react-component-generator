import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';
import type { GeneratedComponent } from '../types';

const mockLocalStorage = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

vi.stubGlobal('localStorage', mockLocalStorage);

describe('useComponentGenerator', () => {
  beforeEach(() => {
    mockLocalStorage.clear();
    vi.clearAllMocks();
  });

  it('초기 로드 시 localStorage가 비어있으면 빈 배열로 시작한다', () => {
    const { result } = renderHook(() => useComponentGenerator());
    expect(result.current.components).toEqual([]);
  });

  it('컴포넌트가 생성되면 localStorage에 저장된다', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ code: 'function Test() {}' }),
      } as Response)
    );

    const { result } = renderHook(() => useComponentGenerator());

    await act(async () => {
      await result.current.generate('테스트 컴포넌트', undefined, 'anthropic');
    });

    const stored = mockLocalStorage.getItem('components');
    expect(stored).toBeTruthy();
    const parsed = JSON.parse(stored!) as GeneratedComponent[];
    expect(parsed).toHaveLength(1);
    expect(parsed[0].prompt).toBe('테스트 컴포넌트');
  });

  it('페이지 새로고침 후 컴포넌트가 복원된다', () => {
    const testComponent: GeneratedComponent = {
      id: 'test-1',
      prompt: '저장된 컴포넌트',
      code: 'function Test() {}',
      createdAt: new Date('2024-01-01'),
    };

    mockLocalStorage.setItem('components', JSON.stringify([testComponent]));

    const { result } = renderHook(() => useComponentGenerator());
    expect(result.current.components).toHaveLength(1);
    expect(result.current.components[0].prompt).toBe('저장된 컴포넌트');
  });

  it('컴포넌트를 삭제하면 localStorage에서도 삭제된다', async () => {
    const testComponent: GeneratedComponent = {
      id: 'test-1',
      prompt: '삭제할 컴포넌트',
      code: 'function Test() {}',
      createdAt: new Date('2024-01-01'),
    };

    mockLocalStorage.setItem('components', JSON.stringify([testComponent]));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      result.current.removeComponent('test-1');
    });

    const stored = mockLocalStorage.getItem('components');
    const parsed = JSON.parse(stored!) as GeneratedComponent[];
    expect(parsed).toHaveLength(0);
  });

  it('전체 삭제 시 localStorage가 비워진다', async () => {
    const testComponent: GeneratedComponent = {
      id: 'test-1',
      prompt: '삭제할 컴포넌트',
      code: 'function Test() {}',
      createdAt: new Date('2024-01-01'),
    };

    mockLocalStorage.setItem('components', JSON.stringify([testComponent]));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      result.current.clearAll();
    });

    const stored = mockLocalStorage.getItem('components');
    const parsed = JSON.parse(stored!) as GeneratedComponent[];
    expect(parsed).toHaveLength(0);
  });
});
