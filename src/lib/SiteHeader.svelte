<script>
    import logo from '../assets/logo.svg';
</script>

<header>
    <div>
        <a href="https://lab.adasha.com/"><img src={logo} width="103" height="32" alt="adasha lab"></a>
    </div>
</header>

<style>
    /* Matches the header of lab.adasha.com, with the logo at the size it shrinks to there */
    header {
        padding-inline: 1rem;
        background: var(--surface);
    }

    /* Inside the header's padding, so the border lines up with the toolbar's contents */
    div {
        padding-block: 0.5rem;
        border-bottom: 1px solid light-dark(#999, #666);
    }

    a {
        display: block;
        width: fit-content;
    }

    img {
        display: block;
    }
</style>
