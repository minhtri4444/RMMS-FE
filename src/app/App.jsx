import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import { store } from '../store/store'
import { AppRoutes } from '../routes/AppRoutes'

export default function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <AppRoutes />
        <Toaster position="top-right" offset={{ top: 64, right: 16 }} visibleToasts={4} />
      </BrowserRouter>
    </Provider>
  )
}
