const f = $('form')
f.onsubmit = async (e) => {
  e.preventDefault()
  const r = await api(f.id, 'POST', data(f))
  location.href =
    f.id === 'register'
      ? '/login.html'
      : r.role === 'admin'
        ? '/admin.html'
        : r.role === 'expert'
          ? '/expert.html'
          : '/profile.html'
}
