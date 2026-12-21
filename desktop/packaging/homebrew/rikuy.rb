cask "rikuy" do
  arch arm: "aarch64", intel: "x64"

  version "0.26.0"
  sha256 arm:   :no_check,
         intel: :no_check

  url "https://github.com/pdfrackebrandt/rikuy/releases/download/v#{version}/Rikuy_#{version}_#{arch}.dmg",
      verified: "github.com/pdfrackebrandt/rikuy/"
  name "Rikuy"
  desc "Offline-first LaTeX editor where you type directly on the typeset page"
  homepage "https://rikuy.rackebrandt.pe/"

  livecheck do
    url :url
    strategy :github_latest
  end

  app "Rikuy.app"

  zap trash: [
    "~/Library/Application Support/pe.rackebrandt.rikuy",
    "~/Library/Caches/pe.rackebrandt.rikuy",
    "~/Library/Preferences/pe.rackebrandt.rikuy.plist",
    "~/Library/Saved Application State/pe.rackebrandt.rikuy.savedState",
  ]
end
