const Footer = () => {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <p>&copy; {new Date().getFullYear()} Guruji Classes Knowledge Base</p>
        <p>About Us | Terms of Service | Privacy Policy</p>
      </div>
    </footer>
  );
};

export default Footer;
