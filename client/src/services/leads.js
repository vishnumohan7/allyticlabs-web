// Lead capture: contact enquiries and newsletter sign-ups. Never cached.
// Errors are ApiError instances; validation failures expose `fieldErrors`.
import { request } from './http';

export const submitEnquiry = (enquiry) => request('/enquiries', { method: 'POST', body: enquiry }).then((r) => r.data);

export const subscribeNewsletter = (email) =>
  request('/newsletter', { method: 'POST', body: { email } }).then((r) => r.data);
