import { createContext, useContext } from 'react'
import { adminApi, type AdminApi } from '../../api/admin'

/** The admin API for the section screens; tests pass a fake one to `<AdminApp adminApi>`. */
export const AdminApiContext = createContext<AdminApi>(adminApi)

export function useAdminApi(): AdminApi {
  return useContext(AdminApiContext)
}
