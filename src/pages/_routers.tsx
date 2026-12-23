import { createBrowserRouter, RouteObject } from 'react-router'

import Layout from './_layout'
import { hiddenNavItems, navItems } from './_navigation'

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Layout,
    children: [...navItems, ...hiddenNavItems].map(
      (item) =>
        ({
          path: item.path,
          Component: item.Component,
        }) as RouteObject,
    ),
  },
])
