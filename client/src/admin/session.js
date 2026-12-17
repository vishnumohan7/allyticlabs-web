import { useRouteLoaderData } from 'react-router';

/** The signed-in user, loaded once by the admin layout. */
export const useAdminUser = () => useRouteLoaderData('admin')?.user;
