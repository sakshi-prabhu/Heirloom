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

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="recipes" element={<Recipes />} />
          <Route path="profile/:id" element={<Profile />} />
          <Route path="talk" element={<TalkChoose />} />
          <Route path="recipe/:id" element={<Recipe />} />
          <Route path="talk/:id" element={<Talk />} />
          <Route path="capture" element={<Capture />} />
          <Route path="capture/record" element={<Record />} />
          <Route path="capture/processing" element={<Processing />} />
          <Route path="review/:id" element={<Review />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        {/* Full-screen, no nav */}
        <Route path="cook/:id" element={<Cook />} />
      </Routes>
    </BrowserRouter>
  )
}
