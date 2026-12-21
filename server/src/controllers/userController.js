export const createUserController = ({ userService }) => ({
  async profile(req, res) {
    const profile = await userService.getProfile(req.user.id);
    res.json({ success: true, data: profile });
  },

  async update(req, res) {
    const user = await userService.updateProfile(req.user.id, req.body);
    res.json({ success: true, data: { user } });
  },
});
