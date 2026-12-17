// Lead capture: contact enquiries and newsletter sign-ups.
// In "mock" mode (Phase 1) nothing leaves the browser. Set VITE_API_MODE=live once the API exists.
import { API_MODE, mockDelay, request } from './http';

export async function submitEnquiry(enquiry) {
  if (API_MODE === 'mock') {
    await mockDelay();
    return { ok: true, mock: true };
  }
  return request('/enquiries', { method: 'POST', body: enquiry });
}

export async function subscribeNewsletter(email) {
  if (API_MODE === 'mock') {
    await mockDelay(400);
    return { ok: true, mock: true };
  }
  return request('/newsletter', { method: 'POST', body: { email } });
}
