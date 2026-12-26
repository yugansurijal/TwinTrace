(function () {
  const buttons = document.querySelectorAll(".accounts button");
  const hidden = document.querySelector('#consent-form input[name="identity"]');
  const allow = document.getElementById("allow");

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      buttons.forEach((other) => other.classList.remove("selected"));
      button.classList.add("selected");
      if (hidden) hidden.value = button.dataset.email;
      if (allow) allow.disabled = false;
    });
  });
})();
