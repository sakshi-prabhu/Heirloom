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
import Join from './pages/Join'
import Family from './pages/Family'
import Kitchen from './pages/Kitchen'
import Voice from './pages/Voice'
import { RequireAuth, RequireRole } from './components/guards'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Open to anyone */}
        <Route path="welcome" element={<Welcome />} />
        <Route path="join/:code" element={<Join />} />

        <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="recipes" element={<Recipes />} />
          <Route path="profile/:id" element={<Profile />} />
          <Route path="profile/:id/voice" element={<Voice />} />
          <Route path="talk" element={<TalkChoose />} />
          <Route path="recipe/:id" element={<Recipe />} />
          <Route path="talk/:id" element={<Talk />} />
          <Route path="family" element={<Family />} />
          <Route path="kitchen" element={<Kitchen />} />
          <Route path="capture" element={<RequireRole action="add"><Capture /></RequireRole>} />
          <Route path="capture/record" element={<RequireRole action="add"><Record /></RequireRole>} />
          <Route path="capture/processing" element={<RequireRole action="add"><Processing /></RequireRole>} />
          <Route path="review/:id" element={<RequireRole action="approve"><Review /></RequireRole>} />
          <Route path="*" element={<NotFound />} />
        </Route>
        {/* Full-screen, no nav */}
        <Route path="cook/:id" element={<Cook />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
