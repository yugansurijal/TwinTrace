const brands = [
  [{ name: 'DigitalOcean', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-0.png' }, { name: 'Honey', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-1.png' }],
  [{ name: 'Gusto', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-2.svg' }, { name: 'Curative', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-3.png' }],
  [{ name: 'GoDaddy', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-4.png' }, { name: 'Hinge Health', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-5.png' }],
  [{ name: 'Massachusetts Institute of Technology', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-6.png' }, { name: 'CityMD', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-7.svg' }],
  [{ name: 'Vimeo', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-8.svg' }, { name: 'Tuft & Needle', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-9.svg' }],
  [{ name: 'Boston University', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-10.svg' }, { name: 'Zomato', src: 'https://assets.21st.dev/42nd/studio/7b9697df93aaee50ff2a323d54fe5e914f2c30709bdbcda8daf7e5b9ff981ea8/assets/logo-11.png' }],
];

export default function App() {
  return (
    <main>
      <section className="customer-brands" aria-labelledby="brands-heading">
        <div className="brands-container">
          <h2 id="brands-heading">Powering support for 12,000+ customer-first brands</h2>
          <div className="brands-grid">
            {brands.map((pair) => (
              <div className="brand-pair" key={pair[0].name}>
                {pair.map((brand) => <img key={brand.name} src={brand.src} alt={brand.name} />)}
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
