import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import Home from './pages/Home'
import Profile from './pages/Profile'
import Recipe from './pages/Recipe'
import Talk from './pages/Talk'
import Cook from './pages/Cook'
import Capture from './pages/Capture'
import Recipes from './pages/Recipes'
import TalkChoose from './pages/TalkChoose'
import Record from './pages/Record'
import Processing from './pages/Processing'
import Review from './pages/Review'
import NotFound from './pages/NotFound'
import Welcome from './pages/Welcome'
import Account from './pages/Account'
import Kitchen from './pages/Kitchen'
import Voice from './pages/Voice'
import { RequireAuth } from './components/guards'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Open to anyone */}
        <Route path="welcome" element={<Welcome />} />

        <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="recipes" element={<Recipes />} />
          <Route path="profile/:id" element={<Profile />} />
          <Route path="profile/:id/voice" element={<Voice />} />
          <Route path="talk" element={<TalkChoose />} />
          <Route path="recipe/:id" element={<Recipe />} />
          <Route path="talk/:id" element={<Talk />} />
          <Route path="account" element={<Account />} />
          <Route path="kitchen" element={<Kitchen />} />
          <Route path="capture" element={<Capture />} />
          <Route path="capture/record" element={<Record />} />
          <Route path="capture/processing" element={<Processing />} />
          <Route path="review/:id" element={<Review />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        {/* Full-screen, no nav */}
        <Route path="cook/:id" element={<Cook />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
